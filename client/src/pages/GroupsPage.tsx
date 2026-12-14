import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Plus, Trash2, UserPlus, Users, X } from 'lucide-react';
import { CurrencyCode, GroupDetails } from '../types';
import { formatCurrency } from '../utils/format';

interface GroupsPageProps {
  groups: GroupDetails[];
  loading: boolean;
  currency: CurrencyCode;
  onCreateGroup: (payload: {
    name: string;
    description: string;
    members: Array<{ name: string; email?: string }>;
  }) => Promise<void>;
  onDeleteGroup: (group: GroupDetails) => void;
  onAddMember: (groupId: string, name: string, email?: string) => Promise<void>;
  onRemoveMember: (groupId: string, memberId: string) => Promise<void>;
  onOpenSplitForGroup: (groupId: string) => void;
}

export const GroupsPage: React.FC<GroupsPageProps> = ({
  groups,
  loading,
  currency,
  onCreateGroup,
  onDeleteGroup,
  onAddMember,
  onRemoveMember,
  onOpenSplitForGroup,
}) => {
  const [groupName, setGroupName] = useState('');
  const [description, setDescription] = useState('');
  const [memberInput, setMemberInput] = useState('');
  const [pendingMembers, setPendingMembers] = useState<Array<{ name: string }>>([]);
  const [creating, setCreating] = useState(false);

  const [newMemberByGroup, setNewMemberByGroup] = useState<Record<string, string>>({});

  const addDraftMember = () => {
    const clean = memberInput.trim();
    if (!clean) return;
    if (pendingMembers.some((m) => m.name.toLowerCase() === clean.toLowerCase())) return;
    setPendingMembers((prev) => [...prev, { name: clean }]);
    setMemberInput('');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) return;
    setCreating(true);
    try {
      await onCreateGroup({
        name: groupName.trim(),
        description: description.trim(),
        members: pendingMembers,
      });
      setGroupName('');
      setDescription('');
      setPendingMembers([]);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-[#F5F7FA]">Groups</h1>
        <p className="text-xs text-[#A9B7C7]">
          Organize shared expenses for College Friends, Roommates, Trips, or Family.
        </p>
      </div>

      {/* Create Group Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 space-y-4 shadow-card"
      >
        <h2 className="text-sm font-semibold text-[#F5F7FA]">Create New Group</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#A9B7C7] mb-1">Group Name *</label>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g., Trip to Chennai"
              required
              className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#A9B7C7] mb-1">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Weekend travel, hotels & food"
              className="w-full rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#A9B7C7] mb-1">
            Add Members (you are added automatically)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={memberInput}
              onChange={(e) => setMemberInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addDraftMember();
                }
              }}
              placeholder="Friend's name (e.g., Arun)"
              className="flex-1 rounded-xl bg-[#101B2D] border border-[#293B50] px-3.5 py-2 text-sm text-[#F5F7FA] focus:outline-none focus:border-[#21C58E]"
            />
            <button
              type="button"
              onClick={addDraftMember}
              className="px-4 py-2 rounded-xl bg-[#101B2D] hover:bg-[#142236] border border-[#293B50] text-xs font-medium text-[#65A9FF]"
            >
              + Add Member
            </button>
          </div>
          {pendingMembers.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2.5">
              {pendingMembers.map((m) => (
                <span
                  key={m.name}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#101B2D] border border-[#293B50] text-xs text-[#F5F7FA]"
                >
                  {m.name}
                  <button
                    type="button"
                    onClick={() =>
                      setPendingMembers((prev) => prev.filter((item) => item.name !== m.name))
                    }
                    className="text-[#A9B7C7] hover:text-[#F87171]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={creating}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#21C58E] hover:bg-[#1bb07e] text-[#091522] text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {creating ? 'Creating...' : 'Create Group'}
          </button>
        </div>
      </form>

      {/* Groups Grid */}
      {loading ? (
        <div className="grid md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-56 rounded-2xl bg-[#192A3E] animate-pulse" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-12 text-center">
          <Users className="w-9 h-9 text-[#73859B] mx-auto mb-3" />
          <p className="text-sm font-semibold text-[#F5F7FA]">No groups created yet</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {groups.map((g, idx) => (
            <motion.div
              key={g.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: idx * 0.04 }}
              className="rounded-2xl bg-[#192A3E] border border-[#293B50] p-5 shadow-card flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#F5F7FA]">{g.name}</h3>
                    {g.description && (
                      <p className="text-xs text-[#A9B7C7] mt-0.5">{g.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteGroup(g)}
                    className="p-1.5 rounded-lg text-[#A9B7C7] hover:text-[#F87171] hover:bg-[#101B2D]"
                    aria-label={`Delete group ${g.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="rounded-xl bg-[#101B2D]/70 border border-[#293B50] p-3">
                    <span className="text-[11px] text-[#A9B7C7]">Group Spend</span>
                    <p className="text-sm font-bold text-[#F5F7FA] tabular-nums mt-0.5">
                      {formatCurrency(g.totalGroupSpend, currency)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#101B2D]/70 border border-[#293B50] p-3">
                    <span className="text-[11px] text-[#A9B7C7]">Outstanding</span>
                    <p className="text-sm font-bold text-[#FBBF24] tabular-nums mt-0.5">
                      {formatCurrency(g.outstandingTotal, currency)}
                    </p>
                  </div>
                </div>

                {/* Members */}
                <div className="mt-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#A9B7C7] mb-2">
                    Members ({g.members.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {g.members.map((m) => (
                      <span
                        key={m.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#101B2D] border border-[#293B50] text-xs text-[#F5F7FA]"
                      >
                        {m.name}
                        {m.userId !== g.createdBy && (
                          <button
                            type="button"
                            onClick={() => void onRemoveMember(g.id, m.id)}
                            className="text-[#73859B] hover:text-[#F87171]"
                            title="Remove member (only if no expenses)"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Inline Add Member */}
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={newMemberByGroup[g.id] ?? ''}
                    onChange={(e) =>
                      setNewMemberByGroup((prev) => ({ ...prev, [g.id]: e.target.value }))
                    }
                    placeholder="Add friend name..."
                    className="flex-1 rounded-xl bg-[#101B2D] border border-[#293B50] px-3 py-1.5 text-xs text-[#F5F7FA] placeholder-[#73859B]"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const val = (newMemberByGroup[g.id] ?? '').trim();
                      if (!val) return;
                      await onAddMember(g.id, val);
                      setNewMemberByGroup((prev) => ({ ...prev, [g.id]: '' }));
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#101B2D] hover:bg-[#142236] border border-[#293B50] text-xs text-[#65A9FF] flex items-center gap-1"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenSplitForGroup(g.id)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#101B2D] hover:bg-[#142236] border border-[#21C58E]/40 text-xs font-semibold text-[#21C58E] transition-colors"
              >
                Open Split Ledger
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};
