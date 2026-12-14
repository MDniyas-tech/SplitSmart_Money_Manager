import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDemoDatasetForUser,
  DEMO_USER_EMAIL,
  DEMO_USER_ID,
  DEMO_USER_NAME,
} from '../data/seed.js';
import {
  AppError,
  Budget,
  ExpenseSplit,
  Group,
  GroupDetails,
  GroupExpense,
  GroupMember,
  Settlement,
  Transaction,
  User,
} from '../types/domain.js';
import { hashPassword, signLocalToken, verifyPassword } from '../utils/auth.js';
import { computeGroupBalances, fromPaise, simplifySettlements, toPaise } from '../utils/money.js';
import {
  CreateGroupExpenseInput,
  CreateGroupInput,
  CreateSettlementInput,
  CreateTransactionInput,
  DataStore,
  UpsertBudgetInput,
} from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.resolve(__dirname, '../../data/store.json');

interface StoredUser extends User {
  passwordHash?: string;
}

interface PersistedSchema {
  users: StoredUser[];
  transactions: Transaction[];
  budgets: Budget[];
  groups: Group[];
  groupMembers: GroupMember[];
  groupExpenses: GroupExpense[];
  expenseSplits: ExpenseSplit[];
  settlements: Settlement[];
}

export class LocalJsonStore implements DataStore {
  readonly mode = 'local' as const;
  private filePath: string;
  private state: PersistedSchema;

  constructor(filePath = DEFAULT_DB_PATH) {
    this.filePath = filePath;
    this.state = this.loadOrInit();
  }

  private loadOrInit(): PersistedSchema {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(this.filePath)) {
      try {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as PersistedSchema;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.transactions)) {
          return parsed;
        }
      } catch {
        // Fallback to fresh demo seed if file is corrupted
      }
    }

    const demoUser: StoredUser = {
      id: DEMO_USER_ID,
      name: DEMO_USER_NAME,
      email: DEMO_USER_EMAIL,
      isDemo: true,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword('demo1234'),
    };
    const demoData = buildDemoDatasetForUser(DEMO_USER_ID, DEMO_USER_NAME, DEMO_USER_EMAIL);
    const fresh: PersistedSchema = {
      users: [demoUser],
      ...demoData,
    };
    this.persist(fresh);
    return fresh;
  }

  private persist(nextState: PersistedSchema = this.state): void {
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  private ensureDemoExists(): StoredUser {
    let demo = this.state.users.find((u) => u.id === DEMO_USER_ID);
    if (!demo) {
      demo = {
        id: DEMO_USER_ID,
        name: DEMO_USER_NAME,
        email: DEMO_USER_EMAIL,
        isDemo: true,
        createdAt: new Date().toISOString(),
        passwordHash: hashPassword('demo1234'),
      };
      this.state.users.push(demo);
      const demoData = buildDemoDatasetForUser(DEMO_USER_ID, DEMO_USER_NAME, DEMO_USER_EMAIL);
      this.state.transactions.push(...demoData.transactions);
      this.state.budgets.push(...demoData.budgets);
      this.state.groups.push(...demoData.groups);
      this.state.groupMembers.push(...demoData.groupMembers);
      this.state.groupExpenses.push(...demoData.groupExpenses);
      this.state.expenseSplits.push(...demoData.expenseSplits);
      this.state.settlements.push(...demoData.settlements);
      this.persist();
    }
    return demo;
  }

  private toPublicUser(u: StoredUser): User {
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      isDemo: Boolean(u.isDemo),
      createdAt: u.createdAt,
    };
  }

  async getUserById(userId: string): Promise<User | null> {
    const found = this.state.users.find((u) => u.id === userId);
    return found ? this.toPublicUser(found) : null;
  }

  async ensureUserProfile(user: User): Promise<User> {
    const existing = this.state.users.find((u) => u.id === user.id);
    if (existing) return this.toPublicUser(existing);
    const created: StoredUser = { ...user };
    this.state.users.push(created);
    this.persist();
    return this.toPublicUser(created);
  }

  async registerLocalUser(name: string, email: string, password: string): Promise<{ user: User; token: string }> {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = this.state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const user: StoredUser = {
      id: crypto.randomUUID(),
      name: name.trim(),
      email: normalizedEmail,
      isDemo: false,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(password),
    };
    this.state.users.push(user);
    this.persist();

    const publicUser = this.toPublicUser(user);
    const token = signLocalToken({
      sub: publicUser.id,
      email: publicUser.email,
      name: publicUser.name,
      isDemo: false,
    });
    return { user: publicUser, token };
  }

  async loginLocalUser(email: string, password: string): Promise<{ user: User; token: string }> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = this.state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }
    const publicUser = this.toPublicUser(user);
    const token = signLocalToken({
      sub: publicUser.id,
      email: publicUser.email,
      name: publicUser.name,
      isDemo: Boolean(publicUser.isDemo),
    });
    return { user: publicUser, token };
  }

  async getOrCreateDemoSession(): Promise<{ user: User; token: string }> {
    const demo = this.ensureDemoExists();
    const publicUser = this.toPublicUser(demo);
    const token = signLocalToken({
      sub: publicUser.id,
      email: publicUser.email,
      name: publicUser.name,
      isDemo: true,
    });
    return { user: publicUser, token };
  }

  async resetDemoUser(): Promise<void> {
    const demoGroupIds = new Set(
      this.state.groups.filter((g) => g.createdBy === DEMO_USER_ID).map((g) => g.id)
    );
    const demoExpenseIds = new Set(
      this.state.groupExpenses.filter((e) => demoGroupIds.has(e.groupId)).map((e) => e.id)
    );

    this.state.transactions = this.state.transactions.filter((t) => t.userId !== DEMO_USER_ID);
    this.state.budgets = this.state.budgets.filter((b) => b.userId !== DEMO_USER_ID);
    this.state.groups = this.state.groups.filter((g) => !demoGroupIds.has(g.id));
    this.state.groupMembers = this.state.groupMembers.filter((m) => !demoGroupIds.has(m.groupId));
    this.state.groupExpenses = this.state.groupExpenses.filter((e) => !demoGroupIds.has(e.groupId));
    this.state.expenseSplits = this.state.expenseSplits.filter((s) => !demoExpenseIds.has(s.expenseId));
    this.state.settlements = this.state.settlements.filter((s) => !demoGroupIds.has(s.groupId));

    const demoData = buildDemoDatasetForUser(DEMO_USER_ID, DEMO_USER_NAME, DEMO_USER_EMAIL);
    this.state.transactions.push(...demoData.transactions);
    this.state.budgets.push(...demoData.budgets);
    this.state.groups.push(...demoData.groups);
    this.state.groupMembers.push(...demoData.groupMembers);
    this.state.groupExpenses.push(...demoData.groupExpenses);
    this.state.expenseSplits.push(...demoData.expenseSplits);
    this.state.settlements.push(...demoData.settlements);
    this.persist();
  }

  async listTransactions(userId: string): Promise<Transaction[]> {
    return this.state.transactions
      .filter((t) => t.userId === userId)
      .sort((a, b) => b.transactionDate.localeCompare(a.transactionDate) || b.createdAt.localeCompare(a.createdAt));
  }

  async createTransaction(userId: string, input: CreateTransactionInput): Promise<Transaction> {
    const now = new Date().toISOString();
    const tx: Transaction = {
      id: crypto.randomUUID(),
      userId,
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    this.state.transactions.push(tx);
    this.persist();
    return tx;
  }

  async updateTransaction(
    userId: string,
    transactionId: string,
    patch: Partial<CreateTransactionInput>
  ): Promise<Transaction> {
    const idx = this.state.transactions.findIndex((t) => t.id === transactionId && t.userId === userId);
    if (idx === -1) {
      throw new AppError('Transaction not found.', 404, 'NOT_FOUND');
    }
    const updated: Transaction = {
      ...this.state.transactions[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.state.transactions[idx] = updated;
    this.persist();
    return updated;
  }

  async deleteTransaction(userId: string, transactionId: string): Promise<void> {
    const idx = this.state.transactions.findIndex((t) => t.id === transactionId && t.userId === userId);
    if (idx === -1) {
      throw new AppError('Transaction not found.', 404, 'NOT_FOUND');
    }
    this.state.transactions.splice(idx, 1);
    this.persist();
  }

  async listBudgets(userId: string, month?: number, year?: number): Promise<Budget[]> {
    return this.state.budgets.filter((b) => {
      if (b.userId !== userId) return false;
      if (month !== undefined && b.month !== month) return false;
      if (year !== undefined && b.year !== year) return false;
      return true;
    });
  }

  async upsertBudget(userId: string, input: UpsertBudgetInput): Promise<Budget> {
    const idx = this.state.budgets.findIndex(
      (b) =>
        b.userId === userId &&
        b.category === input.category &&
        b.month === input.month &&
        b.year === input.year
    );
    if (idx !== -1) {
      this.state.budgets[idx] = {
        ...this.state.budgets[idx],
        limitAmount: input.limitAmount,
      };
      this.persist();
      return this.state.budgets[idx];
    }

    const budget: Budget = {
      id: crypto.randomUUID(),
      userId,
      category: input.category,
      limitAmount: input.limitAmount,
      month: input.month,
      year: input.year,
      createdAt: new Date().toISOString(),
    };
    this.state.budgets.push(budget);
    this.persist();
    return budget;
  }

  async updateBudget(userId: string, budgetId: string, limitAmount: number): Promise<Budget> {
    const idx = this.state.budgets.findIndex((b) => b.id === budgetId && b.userId === userId);
    if (idx === -1) {
      throw new AppError('Budget not found.', 404, 'NOT_FOUND');
    }
    this.state.budgets[idx] = {
      ...this.state.budgets[idx],
      limitAmount,
    };
    this.persist();
    return this.state.budgets[idx];
  }

  async deleteBudget(userId: string, budgetId: string): Promise<void> {
    const idx = this.state.budgets.findIndex((b) => b.id === budgetId && b.userId === userId);
    if (idx === -1) {
      throw new AppError('Budget not found.', 404, 'NOT_FOUND');
    }
    this.state.budgets.splice(idx, 1);
    this.persist();
  }

  private assertGroupAccess(userId: string, groupId: string): Group {
    const group = this.state.groups.find((g) => g.id === groupId);
    if (!group) {
      throw new AppError('Group not found.', 404, 'GROUP_NOT_FOUND');
    }
    const isCreator = group.createdBy === userId;
    const isMember = this.state.groupMembers.some((m) => m.groupId === groupId && m.userId === userId);
    if (!isCreator && !isMember) {
      throw new AppError('You do not have permission to access this group.', 403, 'FORBIDDEN');
    }
    return group;
  }

  private buildGroupDetails(group: Group): GroupDetails {
    const members = this.state.groupMembers.filter((m) => m.groupId === group.id);
    const memberMap = new Map(members.map((m) => [m.id, m]));

    const expenses = this.state.groupExpenses
      .filter((e) => e.groupId === group.id)
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate) || b.createdAt.localeCompare(a.createdAt));

    const expenseIds = new Set(expenses.map((e) => e.id));
    const splits = this.state.expenseSplits.filter((s) => expenseIds.has(s.expenseId));

    const settlements = this.state.settlements
      .filter((s) => s.groupId === group.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const balances = computeGroupBalances(members, expenses, splits, settlements);
    const simplifiedTransfers = simplifySettlements(balances);

    const totalGroupSpendPaise = expenses.reduce((sum, e) => sum + toPaise(e.totalAmount), 0);
    const outstandingPaise = simplifiedTransfers.reduce((sum, t) => sum + toPaise(t.amount), 0);

    return {
      ...group,
      members,
      expenses: expenses.map((e) => ({
        ...e,
        paidByName: memberMap.get(e.paidByMemberId)?.name ?? 'Unknown',
        splits: splits
          .filter((s) => s.expenseId === e.id)
          .map((s) => ({
            ...s,
            memberName: memberMap.get(s.memberId)?.name ?? 'Unknown',
          })),
      })),
      settlements: settlements.map((s) => ({
        ...s,
        payerName: memberMap.get(s.payerMemberId)?.name ?? 'Unknown',
        receiverName: memberMap.get(s.receiverMemberId)?.name ?? 'Unknown',
      })),
      balances,
      simplifiedTransfers,
      totalGroupSpend: fromPaise(totalGroupSpendPaise),
      outstandingTotal: fromPaise(outstandingPaise),
    };
  }

  async listGroupsForUser(userId: string): Promise<GroupDetails[]> {
    const accessible = this.state.groups.filter(
      (g) =>
        g.createdBy === userId ||
        this.state.groupMembers.some((m) => m.groupId === g.id && m.userId === userId)
    );
    return accessible
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((g) => this.buildGroupDetails(g));
  }

  async getGroupDetailsForUser(userId: string, groupId: string): Promise<GroupDetails> {
    const group = this.assertGroupAccess(userId, groupId);
    return this.buildGroupDetails(group);
  }

  async createGroup(
    userId: string,
    ownerName: string,
    ownerEmail: string,
    input: CreateGroupInput
  ): Promise<GroupDetails> {
    const now = new Date().toISOString();
    const group: Group = {
      id: crypto.randomUUID(),
      name: input.name,
      description: input.description,
      createdBy: userId,
      createdAt: now,
    };
    this.state.groups.push(group);

    // Creator is automatically added as the first group member
    const ownerMember: GroupMember = {
      id: crypto.randomUUID(),
      groupId: group.id,
      userId,
      name: ownerName,
      email: ownerEmail,
      createdAt: now,
    };
    this.state.groupMembers.push(ownerMember);

    const seenNames = new Set([ownerName.toLowerCase()]);
    for (const m of input.members) {
      const cleanName = m.name.trim();
      if (!cleanName || seenNames.has(cleanName.toLowerCase())) continue;
      seenNames.add(cleanName.toLowerCase());
      const linkedUser = m.email
        ? this.state.users.find((u) => u.email.toLowerCase() === m.email!.toLowerCase())
        : undefined;

      this.state.groupMembers.push({
        id: crypto.randomUUID(),
        groupId: group.id,
        userId: linkedUser?.id ?? null,
        name: cleanName,
        email: m.email || null,
        createdAt: now,
      });
    }

    this.persist();
    return this.buildGroupDetails(group);
  }

  async deleteGroup(userId: string, groupId: string): Promise<void> {
    const group = this.assertGroupAccess(userId, groupId);
    if (group.createdBy !== userId) {
      throw new AppError('Only the group creator can delete this group.', 403, 'FORBIDDEN');
    }
    const expenseIds = new Set(
      this.state.groupExpenses.filter((e) => e.groupId === groupId).map((e) => e.id)
    );
    this.state.groups = this.state.groups.filter((g) => g.id !== groupId);
    this.state.groupMembers = this.state.groupMembers.filter((m) => m.groupId !== groupId);
    this.state.groupExpenses = this.state.groupExpenses.filter((e) => e.groupId !== groupId);
    this.state.expenseSplits = this.state.expenseSplits.filter((s) => !expenseIds.has(s.expenseId));
    this.state.settlements = this.state.settlements.filter((s) => s.groupId !== groupId);
    this.persist();
  }

  async addGroupMember(
    userId: string,
    groupId: string,
    member: { name: string; email?: string }
  ): Promise<GroupMember> {
    this.assertGroupAccess(userId, groupId);
    const duplicate = this.state.groupMembers.find(
      (m) => m.groupId === groupId && m.name.toLowerCase() === member.name.trim().toLowerCase()
    );
    if (duplicate) {
      throw new AppError('A member with this name already exists in the group.', 409, 'DUPLICATE_MEMBER');
    }
    const linkedUser = member.email
      ? this.state.users.find((u) => u.email.toLowerCase() === member.email!.toLowerCase())
      : undefined;

    const created: GroupMember = {
      id: crypto.randomUUID(),
      groupId,
      userId: linkedUser?.id ?? null,
      name: member.name.trim(),
      email: member.email || null,
      createdAt: new Date().toISOString(),
    };
    this.state.groupMembers.push(created);
    this.persist();
    return created;
  }

  async removeGroupMember(userId: string, groupId: string, memberId: string): Promise<void> {
    const group = this.assertGroupAccess(userId, groupId);
    if (group.createdBy !== userId) {
      throw new AppError('Only the group creator can remove members.', 403, 'FORBIDDEN');
    }
    const member = this.state.groupMembers.find((m) => m.id === memberId && m.groupId === groupId);
    if (!member) {
      throw new AppError('Member not found.', 404, 'MEMBER_NOT_FOUND');
    }
    if (member.userId === group.createdBy) {
      throw new AppError('Group creator cannot be removed.', 400, 'CANNOT_REMOVE_CREATOR');
    }
    const hasActivity =
      this.state.groupExpenses.some((e) => e.groupId === groupId && e.paidByMemberId === memberId) ||
      this.state.expenseSplits.some((s) => s.memberId === memberId) ||
      this.state.settlements.some(
        (s) => s.groupId === groupId && (s.payerMemberId === memberId || s.receiverMemberId === memberId)
      );
    if (hasActivity) {
      throw new AppError(
        'Cannot remove a member who is part of existing group expenses or settlements.',
        400,
        'MEMBER_HAS_ACTIVITY'
      );
    }
    this.state.groupMembers = this.state.groupMembers.filter((m) => m.id !== memberId);
    this.persist();
  }

  async createGroupExpense(
    userId: string,
    groupId: string,
    input: CreateGroupExpenseInput
  ): Promise<GroupExpense> {
    this.assertGroupAccess(userId, groupId);
    const members = this.state.groupMembers.filter((m) => m.groupId === groupId);
    const memberMap = new Map(members.map((m) => [m.id, m]));

    if (!memberMap.has(input.paidByMemberId)) {
      throw new AppError('Payer must belong to this group.', 400, 'INVALID_PAYER');
    }
    for (const s of input.splits) {
      if (!memberMap.has(s.memberId)) {
        throw new AppError('All split participants must belong to this group.', 400, 'INVALID_PARTICIPANT');
      }
    }

    const now = new Date().toISOString();
    const expense: GroupExpense = {
      id: crypto.randomUUID(),
      groupId,
      paidByMemberId: input.paidByMemberId,
      title: input.title,
      totalAmount: input.totalAmount,
      splitType: input.splitType,
      expenseDate: input.expenseDate,
      notes: input.notes,
      createdBy: userId,
      createdAt: now,
    };
    this.state.groupExpenses.push(expense);

    for (const s of input.splits) {
      const m = memberMap.get(s.memberId)!;
      this.state.expenseSplits.push({
        id: crypto.randomUUID(),
        expenseId: expense.id,
        memberId: s.memberId,
        userId: m.userId,
        shareAmount: s.shareAmount,
        percentage: s.percentage,
        settledAmount: 0,
      });
    }

    this.persist();
    return expense;
  }

  async deleteGroupExpense(userId: string, groupId: string, expenseId: string): Promise<void> {
    const group = this.assertGroupAccess(userId, groupId);
    const expense = this.state.groupExpenses.find((e) => e.id === expenseId && e.groupId === groupId);
    if (!expense) {
      throw new AppError('Group expense not found.', 404, 'EXPENSE_NOT_FOUND');
    }
    if (expense.createdBy !== userId && group.createdBy !== userId) {
      throw new AppError('You are not authorized to delete this expense.', 403, 'FORBIDDEN');
    }
    this.state.groupExpenses = this.state.groupExpenses.filter((e) => e.id !== expenseId);
    this.state.expenseSplits = this.state.expenseSplits.filter((s) => s.expenseId !== expenseId);
    this.persist();
  }

  async createSettlement(
    userId: string,
    groupId: string,
    input: CreateSettlementInput
  ): Promise<Settlement> {
    this.assertGroupAccess(userId, groupId);
    const members = this.state.groupMembers.filter((m) => m.groupId === groupId);
    const memberIds = new Set(members.map((m) => m.id));
    if (!memberIds.has(input.payerMemberId) || !memberIds.has(input.receiverMemberId)) {
      throw new AppError('Settlement participants must belong to this group.', 400, 'INVALID_PARTICIPANT');
    }
    if (input.payerMemberId === input.receiverMemberId) {
      throw new AppError('Payer and receiver cannot be the same member.', 400, 'SAME_MEMBER');
    }

    const settlement: Settlement = {
      id: crypto.randomUUID(),
      groupId,
      payerMemberId: input.payerMemberId,
      receiverMemberId: input.receiverMemberId,
      amount: input.amount,
      status: 'completed',
      notes: input.notes,
      createdBy: userId,
      createdAt: new Date().toISOString(),
    };
    this.state.settlements.push(settlement);
    this.persist();
    return settlement;
  }
}
