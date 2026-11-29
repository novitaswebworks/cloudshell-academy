'use client';

import React from 'react';
import { MessageSquare, User, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export interface Discussion {
  id: string;
  title: string;
  content: string;
  author: {
    name: string | null;
  };
  _count: {
    comments: number;
  };
  createdAt: string;
}

interface DiscussionListProps {
  discussions: Discussion[];
}

export default function DiscussionList({ discussions }: DiscussionListProps) {
  if (discussions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-neutral-500 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 ">
        <MessageSquare size={48} className="mb-4 opacity-20" />
        <p className="text-lg font-medium">No discussions yet</p>
        <p className="text-sm">Be the first to start a conversation!</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {discussions.map((discussion) => (
        <div
          key={discussion.id}
          className="group p-5 bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 hover:border-brand-500/50 dark:hover:border-brand-400/50 transition-all "
        >
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
                {discussion.title}
              </h3>
              <p className="text-neutral-600 dark:text-neutral-400 line-clamp-2 text-sm leading-relaxed">
                {discussion.content}
              </p>
            </div>
          </div>
          
          <div className="mt-6 flex items-center gap-4 text-xs font-medium text-neutral-500 dark:text-neutral-500">
            <div className="flex items-center gap-1.5 bg-neutral-100 dark:bg-neutral-800 px-2.5 py-1 rounded-full">
              <User size={12} className="text-brand-500" />
              <span>{discussion.author.name || 'Anonymous'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock size={12} />
              <span>{formatDistanceToNow(new Date(discussion.createdAt))} ago</span>
            </div>
            <div className="flex items-center gap-1.5 ml-auto text-brand-600 dark:text-brand-400">
              <MessageSquare size={12} />
              <span>{discussion._count.comments} comments</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
