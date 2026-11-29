'use client';

import React from 'react';
import { Trophy, Medal, Award } from 'lucide-react';

export interface LeaderboardEntry {
  id: string;
  name: string;
  totalScore: number;
  achievementCount: number;
}

interface LeaderboardWidgetProps {
  entries: LeaderboardEntry[];
}

export default function LeaderboardWidget({ entries }: LeaderboardWidgetProps) {
  return (
    <div className="bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 overflow-hidden">
      <div className="p-4 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/50 flex items-center gap-2">
        <Trophy size={18} className="text-amber-500" />
        <h2 className="font-bold text-neutral-900 dark:text-white">Top Learners</h2>
      </div>
      <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
        {entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-neutral-500">
            No rankings yet
          </div>
        ) : (
          entries.map((user, index) => (
            <div key={user.id} className="p-4 flex items-center gap-3 group hover:bg-neutral-50 dark:hover:bg-neutral-800/30 transition-colors">
              <div className="relative flex-shrink-0">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                  index === 0 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400' :
                  index === 1 ? 'bg-neutral-200 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-300' :
                  index === 2 ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-400' :
                  'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-500'
                }`}>
                  {index + 1}
                </div>
                {index < 3 && (
                  <div className="absolute -top-1 -right-1">
                    {index === 0 ? <Medal size={12} className="text-amber-500" /> :
                     index === 1 ? <Medal size={12} className="text-neutral-400" /> :
                     <Medal size={12} className="text-orange-400" />}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm text-neutral-900 dark:text-white truncate">
                  {user.name}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[13px] font-bold text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-900/30 px-1.5 py-0.5 rounded">
                    {user.totalScore} XP
                  </span>
                  <div className="flex items-center gap-0.5 text-[13px] text-neutral-500">
                    <Award size={10} />
                    <span>{user.achievementCount}</span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
