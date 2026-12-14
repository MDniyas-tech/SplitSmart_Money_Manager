import { createClient, SupabaseClient } from '@supabase/supabase-js';
import WebSocket from 'ws';
import { env } from '../config/env.js';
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
import { computeGroupBalances, fromPaise, simplifySettlements, toPaise } from '../utils/money.js';
import {
  CreateGroupExpenseInput,
  CreateGroupInput,
  CreateSettlementInput,
  CreateTransactionInput,
  DataStore,
  UpsertBudgetInput,
} from './types.js';

export class SupabaseStore implements DataStore {
  readonly mode = 'supabase' as const;
  private admin: SupabaseClient;

  constructor() {
    this.admin = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { transport: WebSocket as unknown as typeof globalThis.WebSocket },
    });
  }

  async verifyAccessToken(token: string): Promise<User | null> {
    const { data, error } = await this.admin.auth.getUser(token);
    if (error || !data.user) return null;
    const u = data.user;
    const name =
      (typeof u.user_metadata?.name === 'string' && u.user_metadata.name.trim()) ||
      (typeof u.user_metadata?.full_name === 'string' && u.user_metadata.full_name.trim()) ||
      u.email?.split('@')[0] ||
      'User';
    return this.ensureUserProfile({
      id: u.id,
      name,
      email: u.email ?? `${u.id}@users.local`,
      isDemo: false,
      createdAt: u.created_at,
    });
  }

  async getUserById(userId: string): Promise<User | null> {
    const { data, error } = await this.admin
      .from('users')
      .select('id, name, email, created_at')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw new AppError(error.message, 500, 'DB_ERROR');
    if (!data) return null;
    return {
      id: data.id,
      name: data.name,
      email: data.email,
      isDemo: false,
      createdAt: data.created_at,
    };
  }

  async ensureUserProfile(user: User): Promise<User> {
    const { data, error } = await this.admin
      .from('users')
      .upsert(
        {
          id: user.id,
          name: user.name,
          email: user.email.toLowerCase(),
        },
        { onConflict: 'id' }
      )
      .select('id, name, email, created_at')
      .single();

    if (error) throw new AppError(error.message, 500, 'DB_ERROR');
    return {
      id: data.id,
      name: data.name,
      email: data.email,
      isDemo: false,
      createdAt: data.created_at,
    };
  }

  async getOrCreateDemoSession(): Promise<{ user: User; token: string }> {
    throw new AppError('Demo sessions are handled by demo store.', 500, 'UNSUPPORTED');
  }

  async resetDemoUser(): Promise<void> {
    // Handled by demo store
  }

  private mapTx(row: Record<string, unknown>): Transaction {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      title: String(row.title),
      amount: Number(row.amount),
      category: row.category as Transaction['category'],
      type: row.type as Transaction['type'],
      paymentMethod: row.payment_method as Transaction['paymentMethod'],
      transactionDate: String(row.transaction_date).slice(0, 10),
      description: String(row.description ?? ''),
      notes: String(row.notes ?? ''),
      isRecurring: Boolean(row.is_recurring),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  async listTransactions(userId: string): Promise<Transaction[]> {
    const { data, error } = await this.admin
      .from('transactions')
      .select('*')
      .eq('user_id', userId)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw new AppError(error.message, 500, 'DB_ERROR');
    return (data ?? []).map((r) => this.mapTx(r));
  }

  async createTransaction(userId: string, input: CreateTransactionInput): Promise<Transaction> {
    const { data, error } = await this.admin
      .from('transactions')
      .insert({
        user_id: userId,
        title: input.title,
        amount: input.amount,
        category: input.category,
        type: input.type,
        payment_method: input.paymentMethod,
        transaction_date: input.transactionDate,
        description: input.description,
        notes: input.notes,
        is_recurring: input.isRecurring,
      })
      .select('*')
      .single();

    if (error) throw new AppError(error.message, 400, 'DB_ERROR');
    return this.mapTx(data);
  }

  async updateTransaction(
    userId: string,
    transactionId: string,
    patch: Partial<CreateTransactionInput>
  ): Promise<Transaction> {
    const updatePayload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.title !== undefined) updatePayload.title = patch.title;
    if (patch.amount !== undefined) updatePayload.amount = patch.amount;
    if (patch.category !== undefined) updatePayload.category = patch.category;
    if (patch.type !== undefined) updatePayload.type = patch.type;
    if (patch.paymentMethod !== undefined) updatePayload.payment_method = patch.paymentMethod;
    if (patch.transactionDate !== undefined) updatePayload.transaction_date = patch.transactionDate;
    if (patch.description !== undefined) updatePayload.description = patch.description;
    if (patch.notes !== undefined) updatePayload.notes = patch.notes;
    if (patch.isRecurring !== undefined) updatePayload.is_recurring = patch.isRecurring;

    const { data, error } = await this.admin
      .from('transactions')
      .update(updatePayload)
      .eq('id', transactionId)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();

    if (error) throw new AppError(error.message, 400, 'DB_ERROR');
    if (!data) throw new AppError('Transaction not found.', 404, 'NOT_FOUND');
    return this.mapTx(data);
  }

  async deleteTransaction(userId: string, transactionId: string): Promise<void> {
    const { data, error } = await this.admin
      .from('transactions')
      .delete()
      .eq('id', transactionId)
      .eq('user_id', userId)
      .select('id');

    if (error) throw new AppError(error.message, 400, 'DB_ERROR');
    if (!data || data.length === 0) throw new AppError('Transaction not found.', 404, 'NOT_FOUND');
  }

  private mapBudget(row: Record<string, unknown>): Budget {
    return {
      id: String(row.id),
      userId: String(row.user_id),
      category: row.category as Budget['category'],
      limitAmount: Number(row.limit_amount),
      month: Number(row.month),
      year: Number(row.year),
      createdAt: String(row.created_at),
    };
  }

  async listBudgets(userId: string, month?: number, year?: number): Promise<Budget[]> {
    let query = this.admin.from('budgets').select('*').eq('user_id', userId);
    if (month !== undefined) query = query.eq('month', month);
    if (year !== undefined) query = query.eq('year', year);
    const { data, error } = await query;
    if (error) throw new AppError(error.message, 500, 'DB_ERROR');
    return (data ?? []).map((r) => this.mapBudget(r));
  }

  async upsertBudget(userId: string, input: UpsertBudgetInput): Promise<Budget> {
    const { data, error } = await this.admin
      .from('budgets')
      .upsert(
        {
          user_id: userId,
          category: input.category,
          limit_amount: input.limitAmount,
          month: input.month,
          year: input.year,
        },
        { onConflict: 'user_id,category,month,year' }
      )
      .select('*')
      .single();

    if (error) throw new AppError(error.message, 400, 'DB_ERROR');
    return this.mapBudget(data);
  }

  async updateBudget(userId: string, budgetId: string, limitAmount: number): Promise<Budget> {
    const { data, error } = await this.admin
      .from('budgets')
      .update({ limit_amount: limitAmount })
      .eq('id', budgetId)
      .eq('user_id', userId)
      .select('*')
      .maybeSingle();

    if (error) throw new AppError(error.message, 400, 'DB_ERROR');
    if (!data) throw new AppError('Budget not found.', 404, 'NOT_FOUND');
    return this.mapBudget(data);
  }

  async deleteBudget(userId: string, budgetId: string): Promise<void> {
    const { data, error } = await this.admin
      .from('budgets')
      .delete()
      .eq('id', budgetId)
      .eq('user_id', userId)
      .select('id');

    if (error) throw new AppError(error.message, 400, 'DB_ERROR');
    if (!data || data.length === 0) throw new AppError('Budget not found.', 404, 'NOT_FOUND');
  }

  private async assertGroupAccess(userId: string, groupId: string): Promise<Group> {
    const { data: g, error } = await this.admin
      .from('groups')
      .select('*')
      .eq('id', groupId)
      .maybeSingle();

    if (error) throw new AppError(error.message, 500, 'DB_ERROR');
    if (!g) throw new AppError('Group not found.', 404, 'GROUP_NOT_FOUND');

    if (g.created_by !== userId) {
      const { data: membership } = await this.admin
        .from('group_members')
        .select('id')
        .eq('group_id', groupId)
        .eq('user_id', userId)
        .maybeSingle();
      if (!membership) {
        throw new AppError('You do not have permission to access this group.', 403, 'FORBIDDEN');
      }
    }

    return {
      id: g.id,
      name: g.name,
      description: g.description ?? '',
      createdBy: g.created_by,
      createdAt: g.created_at,
    };
  }

  private async buildGroupDetails(group: Group): Promise<GroupDetails> {
    const [membersRes, expensesRes, settlementsRes] = await Promise.all([
      this.admin.from('group_members').select('*').eq('group_id', group.id).order('created_at', { ascending: true }),
      this.admin
        .from('group_expenses')
        .select('*')
        .eq('group_id', group.id)
        .order('expense_date', { ascending: false })
        .order('created_at', { ascending: false }),
      this.admin
        .from('settlements')
        .select('*')
        .eq('group_id', group.id)
        .order('created_at', { ascending: false }),
    ]);

    if (membersRes.error) throw new AppError(membersRes.error.message, 500, 'DB_ERROR');
    if (expensesRes.error) throw new AppError(expensesRes.error.message, 500, 'DB_ERROR');
    if (settlementsRes.error) throw new AppError(settlementsRes.error.message, 500, 'DB_ERROR');

    const members: GroupMember[] = (membersRes.data ?? []).map((m) => ({
      id: m.id,
      groupId: m.group_id,
      userId: m.user_id,
      name: m.name,
      email: m.email,
      createdAt: m.created_at,
    }));
    const memberMap = new Map(members.map((m) => [m.id, m]));

    const expenses: GroupExpense[] = (expensesRes.data ?? []).map((e) => ({
      id: e.id,
      groupId: e.group_id,
      paidByMemberId: e.paid_by,
      title: e.title,
      totalAmount: Number(e.total_amount),
      splitType: e.split_type,
      expenseDate: String(e.expense_date).slice(0, 10),
      notes: e.notes ?? '',
      createdBy: e.created_by,
      createdAt: e.created_at,
    }));

    const expenseIds = expenses.map((e) => e.id);
    let splits: ExpenseSplit[] = [];
    if (expenseIds.length > 0) {
      const splitsRes = await this.admin.from('expense_splits').select('*').in('expense_id', expenseIds);
      if (splitsRes.error) throw new AppError(splitsRes.error.message, 500, 'DB_ERROR');
      splits = (splitsRes.data ?? []).map((s) => ({
        id: s.id,
        expenseId: s.expense_id,
        memberId: s.member_id,
        userId: s.user_id,
        shareAmount: Number(s.share_amount),
        percentage: s.percentage !== null ? Number(s.percentage) : null,
        settledAmount: Number(s.settled_amount ?? 0),
      }));
    }

    const settlements: Settlement[] = (settlementsRes.data ?? []).map((s) => ({
      id: s.id,
      groupId: s.group_id,
      payerMemberId: s.payer_id,
      receiverMemberId: s.receiver_id,
      amount: Number(s.amount),
      status: s.status,
      notes: s.notes ?? '',
      createdBy: s.created_by,
      createdAt: s.created_at,
    }));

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
    const [createdRes, memberRes] = await Promise.all([
      this.admin.from('groups').select('*').eq('created_by', userId),
      this.admin.from('group_members').select('group_id').eq('user_id', userId),
    ]);

    if (createdRes.error) throw new AppError(createdRes.error.message, 500, 'DB_ERROR');
    if (memberRes.error) throw new AppError(memberRes.error.message, 500, 'DB_ERROR');

    const groupMap = new Map<string, Group>();
    for (const g of createdRes.data ?? []) {
      groupMap.set(g.id, {
        id: g.id,
        name: g.name,
        description: g.description ?? '',
        createdBy: g.created_by,
        createdAt: g.created_at,
      });
    }

    const memberGroupIds = (memberRes.data ?? [])
      .map((r) => r.group_id as string)
      .filter((id) => !groupMap.has(id));

    if (memberGroupIds.length > 0) {
      const extraRes = await this.admin.from('groups').select('*').in('id', memberGroupIds);
      if (extraRes.error) throw new AppError(extraRes.error.message, 500, 'DB_ERROR');
      for (const g of extraRes.data ?? []) {
        groupMap.set(g.id, {
          id: g.id,
          name: g.name,
          description: g.description ?? '',
          createdBy: g.created_by,
          createdAt: g.created_at,
        });
      }
    }

    const groups = Array.from(groupMap.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    return Promise.all(groups.map((g) => this.buildGroupDetails(g)));
  }

  async getGroupDetailsForUser(userId: string, groupId: string): Promise<GroupDetails> {
    const group = await this.assertGroupAccess(userId, groupId);
    return this.buildGroupDetails(group);
  }

  async createGroup(
    userId: string,
    ownerName: string,
    ownerEmail: string,
    input: CreateGroupInput
  ): Promise<GroupDetails> {
    const { data: g, error } = await this.admin
      .from('groups')
      .insert({
        name: input.name,
        description: input.description,
        created_by: userId,
      })
      .select('*')
      .single();

    if (error) throw new AppError(error.message, 400, 'DB_ERROR');

    const membersToInsert: Array<{ group_id: string; user_id: string | null; name: string; email: string | null }> = [
      { group_id: g.id, user_id: userId, name: ownerName, email: ownerEmail },
    ];

    const seen = new Set([ownerName.toLowerCase()]);
    for (const m of input.members) {
      const cleanName = m.name.trim();
      if (!cleanName || seen.has(cleanName.toLowerCase())) continue;
      seen.add(cleanName.toLowerCase());
      let linkedUserId: string | null = null;
      if (m.email) {
        const { data: matched } = await this.admin
          .from('users')
          .select('id')
          .eq('email', m.email.toLowerCase())
          .maybeSingle();
        linkedUserId = matched?.id ?? null;
      }
      membersToInsert.push({
        group_id: g.id,
        user_id: linkedUserId,
        name: cleanName,
        email: m.email || null,
      });
    }

    const { error: mErr } = await this.admin.from('group_members').insert(membersToInsert);
    if (mErr) throw new AppError(mErr.message, 400, 'DB_ERROR');

    return this.buildGroupDetails({
      id: g.id,
      name: g.name,
      description: g.description ?? '',
      createdBy: g.created_by,
      createdAt: g.created_at,
    });
  }

  async deleteGroup(userId: string, groupId: string): Promise<void> {
    const group = await this.assertGroupAccess(userId, groupId);
    if (group.createdBy !== userId) {
      throw new AppError('Only the group creator can delete this group.', 403, 'FORBIDDEN');
    }
    const { error } = await this.admin.from('groups').delete().eq('id', groupId);
    if (error) throw new AppError(error.message, 400, 'DB_ERROR');
  }

  async addGroupMember(
    userId: string,
    groupId: string,
    member: { name: string; email?: string }
  ): Promise<GroupMember> {
    await this.assertGroupAccess(userId, groupId);

    let linkedUserId: string | null = null;
    if (member.email) {
      const { data: matched } = await this.admin
        .from('users')
        .select('id')
        .eq('email', member.email.toLowerCase())
        .maybeSingle();
      linkedUserId = matched?.id ?? null;
    }

    const { data, error } = await this.admin
      .from('group_members')
      .insert({
        group_id: groupId,
        user_id: linkedUserId,
        name: member.name.trim(),
        email: member.email || null,
      })
      .select('*')
      .single();

    if (error) throw new AppError(error.message, 400, 'DB_ERROR');
    return {
      id: data.id,
      groupId: data.group_id,
      userId: data.user_id,
      name: data.name,
      email: data.email,
      createdAt: data.created_at,
    };
  }

  async removeGroupMember(userId: string, groupId: string, memberId: string): Promise<void> {
    const group = await this.assertGroupAccess(userId, groupId);
    if (group.createdBy !== userId) {
      throw new AppError('Only the group creator can remove members.', 403, 'FORBIDDEN');
    }
    const { error } = await this.admin
      .from('group_members')
      .delete()
      .eq('id', memberId)
      .eq('group_id', groupId);
    if (error) throw new AppError(error.message, 400, 'DB_ERROR');
  }

  async createGroupExpense(
    userId: string,
    groupId: string,
    input: CreateGroupExpenseInput
  ): Promise<GroupExpense> {
    await this.assertGroupAccess(userId, groupId);
    const { data: members, error: mErr } = await this.admin
      .from('group_members')
      .select('id, user_id')
      .eq('group_id', groupId);

    if (mErr) throw new AppError(mErr.message, 500, 'DB_ERROR');
    const memberMap = new Map((members ?? []).map((m) => [m.id as string, m.user_id as string | null]));
    if (!memberMap.has(input.paidByMemberId)) {
      throw new AppError('Payer must belong to this group.', 400, 'INVALID_PAYER');
    }
    for (const s of input.splits) {
      if (!memberMap.has(s.memberId)) {
        throw new AppError('All split participants must belong to this group.', 400, 'INVALID_PARTICIPANT');
      }
    }

    const { data: exp, error: eErr } = await this.admin
      .from('group_expenses')
      .insert({
        group_id: groupId,
        paid_by: input.paidByMemberId,
        title: input.title,
        total_amount: input.totalAmount,
        split_type: input.splitType,
        expense_date: input.expenseDate,
        notes: input.notes,
        created_by: userId,
      })
      .select('*')
      .single();

    if (eErr) throw new AppError(eErr.message, 400, 'DB_ERROR');

    const splitRows = input.splits.map((s) => ({
      expense_id: exp.id,
      member_id: s.memberId,
      user_id: memberMap.get(s.memberId) ?? null,
      share_amount: s.shareAmount,
      percentage: s.percentage,
      settled_amount: 0,
    }));

    const { error: sErr } = await this.admin.from('expense_splits').insert(splitRows);
    if (sErr) {
      await this.admin.from('group_expenses').delete().eq('id', exp.id);
      throw new AppError(sErr.message, 400, 'DB_ERROR');
    }

    return {
      id: exp.id,
      groupId: exp.group_id,
      paidByMemberId: exp.paid_by,
      title: exp.title,
      totalAmount: Number(exp.total_amount),
      splitType: exp.split_type,
      expenseDate: String(exp.expense_date).slice(0, 10),
      notes: exp.notes ?? '',
      createdBy: exp.created_by,
      createdAt: exp.created_at,
    };
  }

  async deleteGroupExpense(userId: string, groupId: string, expenseId: string): Promise<void> {
    const group = await this.assertGroupAccess(userId, groupId);
    const { data: exp } = await this.admin
      .from('group_expenses')
      .select('id, created_by')
      .eq('id', expenseId)
      .eq('group_id', groupId)
      .maybeSingle();

    if (!exp) throw new AppError('Group expense not found.', 404, 'EXPENSE_NOT_FOUND');
    if (exp.created_by !== userId && group.createdBy !== userId) {
      throw new AppError('You are not authorized to delete this expense.', 403, 'FORBIDDEN');
    }

    const { error } = await this.admin.from('group_expenses').delete().eq('id', expenseId);
    if (error) throw new AppError(error.message, 400, 'DB_ERROR');
  }

  async createSettlement(
    userId: string,
    groupId: string,
    input: CreateSettlementInput
  ): Promise<Settlement> {
    await this.assertGroupAccess(userId, groupId);
    const { data: members } = await this.admin
      .from('group_members')
      .select('id')
      .eq('group_id', groupId);
    const memberIds = new Set((members ?? []).map((m) => m.id as string));

    if (!memberIds.has(input.payerMemberId) || !memberIds.has(input.receiverMemberId)) {
      throw new AppError('Settlement participants must belong to this group.', 400, 'INVALID_PARTICIPANT');
    }
    if (input.payerMemberId === input.receiverMemberId) {
      throw new AppError('Payer and receiver cannot be the same member.', 400, 'SAME_MEMBER');
    }

    const { data, error } = await this.admin
      .from('settlements')
      .insert({
        group_id: groupId,
        payer_id: input.payerMemberId,
        receiver_id: input.receiverMemberId,
        amount: input.amount,
        status: 'completed',
        notes: input.notes,
        created_by: userId,
      })
      .select('*')
      .single();

    if (error) throw new AppError(error.message, 400, 'DB_ERROR');
    return {
      id: data.id,
      groupId: data.group_id,
      payerMemberId: data.payer_id,
      receiverMemberId: data.receiver_id,
      amount: Number(data.amount),
      status: data.status,
      notes: data.notes ?? '',
      createdBy: data.created_by,
      createdAt: data.created_at,
    };
  }
}
