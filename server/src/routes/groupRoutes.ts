import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getStoreForUser } from '../repositories/index.js';
import { AppError } from '../types/domain.js';
import {
  computeCustomSplit,
  computeEqualSplit,
  computePercentageSplit,
} from '../utils/money.js';
import {
  groupCreateSchema,
  groupExpenseCreateSchema,
  groupMemberAddSchema,
  settlementCreateSchema,
} from '../utils/validation.js';

export const groupRouter = Router();

groupRouter.use(requireAuth);

groupRouter.get('/', async (req, res, next) => {
  try {
    const user = req.user!;
    const store = getStoreForUser(Boolean(user.isDemo));
    const groups = await store.listGroupsForUser(user.id);
    res.json({ groups });
  } catch (err) {
    next(err);
  }
});

groupRouter.post('/', async (req, res, next) => {
  try {
    const user = req.user!;
    const parsed = groupCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid group data.', 400, 'VALIDATION_ERROR');
    }
    const store = getStoreForUser(Boolean(user.isDemo));
    const group = await store.createGroup(user.id, user.name, user.email, parsed.data);
    res.status(201).json({ group });
  } catch (err) {
    next(err);
  }
});

groupRouter.get('/:groupId', async (req, res, next) => {
  try {
    const user = req.user!;
    const store = getStoreForUser(Boolean(user.isDemo));
    const group = await store.getGroupDetailsForUser(user.id, req.params.groupId);
    res.json({ group });
  } catch (err) {
    next(err);
  }
});

groupRouter.delete('/:groupId', async (req, res, next) => {
  try {
    const user = req.user!;
    const store = getStoreForUser(Boolean(user.isDemo));
    await store.deleteGroup(user.id, req.params.groupId);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

groupRouter.post('/:groupId/members', async (req, res, next) => {
  try {
    const user = req.user!;
    const parsed = groupMemberAddSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid member data.', 400, 'VALIDATION_ERROR');
    }
    const store = getStoreForUser(Boolean(user.isDemo));
    await store.addGroupMember(user.id, req.params.groupId, parsed.data);
    const group = await store.getGroupDetailsForUser(user.id, req.params.groupId);
    res.status(201).json({ group });
  } catch (err) {
    next(err);
  }
});

groupRouter.delete('/:groupId/members/:memberId', async (req, res, next) => {
  try {
    const user = req.user!;
    const store = getStoreForUser(Boolean(user.isDemo));
    await store.removeGroupMember(user.id, req.params.groupId, req.params.memberId);
    const group = await store.getGroupDetailsForUser(user.id, req.params.groupId);
    res.json({ group });
  } catch (err) {
    next(err);
  }
});

groupRouter.post('/:groupId/expenses', async (req, res, next) => {
  try {
    const user = req.user!;
    const parsed = groupExpenseCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid group expense data.', 400, 'VALIDATION_ERROR');
    }

    const store = getStoreForUser(Boolean(user.isDemo));
    const existingGroup = await store.getGroupDetailsForUser(user.id, req.params.groupId);
    const data = parsed.data;

    let computedSplits;
    if (data.splitType === 'equal') {
      const participants =
        data.participantMemberIds && data.participantMemberIds.length > 0
          ? data.participantMemberIds
          : existingGroup.members.map((m) => m.id);
      computedSplits = computeEqualSplit(data.totalAmount, participants);
    } else if (data.splitType === 'custom') {
      if (!data.customSplits || data.customSplits.length === 0) {
        throw new AppError('Custom split entries are required.', 400, 'VALIDATION_ERROR');
      }
      computedSplits = computeCustomSplit(data.totalAmount, data.customSplits);
    } else {
      if (!data.percentageSplits || data.percentageSplits.length === 0) {
        throw new AppError('Percentage split entries are required.', 400, 'VALIDATION_ERROR');
      }
      computedSplits = computePercentageSplit(data.totalAmount, data.percentageSplits);
    }

    await store.createGroupExpense(user.id, req.params.groupId, {
      title: data.title,
      totalAmount: data.totalAmount,
      paidByMemberId: data.paidByMemberId,
      splitType: data.splitType,
      expenseDate: data.expenseDate,
      notes: data.notes,
      splits: computedSplits.map((s) => ({
        memberId: s.memberId,
        shareAmount: s.shareAmount,
        percentage: s.percentage,
      })),
    });

    const updatedGroup = await store.getGroupDetailsForUser(user.id, req.params.groupId);
    res.status(201).json({ group: updatedGroup });
  } catch (err) {
    next(err);
  }
});

groupRouter.delete('/:groupId/expenses/:expenseId', async (req, res, next) => {
  try {
    const user = req.user!;
    const store = getStoreForUser(Boolean(user.isDemo));
    await store.deleteGroupExpense(user.id, req.params.groupId, req.params.expenseId);
    const updatedGroup = await store.getGroupDetailsForUser(user.id, req.params.groupId);
    res.json({ group: updatedGroup });
  } catch (err) {
    next(err);
  }
});

groupRouter.post('/:groupId/settlements', async (req, res, next) => {
  try {
    const user = req.user!;
    const parsed = settlementCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message ?? 'Invalid settlement data.', 400, 'VALIDATION_ERROR');
    }
    const store = getStoreForUser(Boolean(user.isDemo));
    await store.createSettlement(user.id, req.params.groupId, parsed.data);
    const updatedGroup = await store.getGroupDetailsForUser(user.id, req.params.groupId);
    res.status(201).json({ group: updatedGroup });
  } catch (err) {
    next(err);
  }
});
