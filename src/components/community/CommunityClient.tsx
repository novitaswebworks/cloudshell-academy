'use client';

import React, { useState, useEffect } from 'react';
import { Users, Plus, LayoutGrid, ListFilter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import DiscussionList, { Discussion } from './DiscussionList';
import LeaderboardWidget, { LeaderboardEntry } from './LeaderboardWidget';
import NewDiscussionModal from './NewDiscussionModal';

async function loadCommunity(): Promise<{ discussions: Discussion[]; leaderboard: LeaderboardEntry[] }> {
  const [discussionsRes, leaderboardRes] = await Promise.all([
    fetch('/api/community/discussions'),
    fetch('/api/community/leaderboard'),
  ]);
  return { discussions: await discussionsRes.json(), leaderboard: await leaderboardRes.json() };
}

export default function CommunityClient() {
  const [discussions, setDiscussions] = useState<Discussion[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const fetchData = () =>
    loadCommunity()
      .then(({ discussions, leaderboard }) => {
        setDiscussions(discussions);
        setLeaderboard(leaderboard);
      })
      .catch((error) => console.error('Failed to fetch community data:', error))
      .finally(() => setIsLoading(false));

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount
  }, []);

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-12">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-neutral-500 font-medium animate-pulse">Loading community...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-neutral-50 dark:bg-neutral-950">
      {/* Header section */}
      <div className="bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 dark:bg-brand-900/30 text-brand-600 dark:text-brand-400 text-xs font-bold ">
                <Users size={14} />
                Community Hub
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold text-neutral-900 dark:text-white tracking-tight">
                Learn Together, Grow Together
              </h1>
              <p className="text-neutral-500 dark:text-neutral-400 max-w-2xl text-lg">
                Connect with fellow students, share your projects, and climb the leaderboard.
              </p>
            </div>
            <Button 
              size="lg" 
              className="rounded-lg gap-2"
              onClick={() => setIsModalOpen(true)}
            >
              <Plus size={18} />
              Start a Discussion
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Content: Discussions */}
          <div className="lg:col-span-8 space-y-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xl font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <LayoutGrid size={20} className="text-brand-500" />
                Latest Discussions
              </h2>
              <div className="flex items-center gap-2 text-sm font-medium text-neutral-500 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 px-3 py-1.5 rounded-lg ">
                <ListFilter size={16} />
                <span>Recent</span>
              </div>
            </div>
            
            <DiscussionList discussions={discussions} />
          </div>

          {/* Sidebar: Leaderboard */}
          <div className="lg:col-span-4 space-y-6">
            <LeaderboardWidget entries={leaderboard} />
            
            <div className="bg-brand-600 rounded-lg p-6 text-white ">
              <h3 className="text-lg font-bold mb-2">Platform Stats</h3>
              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="bg-white/10 rounded-lg p-3">
                  <p className="text-white/60 text-[13px] font-bold ">Discussions</p>
                  <p className="text-xl font-bold">{discussions.length}</p>
                </div>
                <div className="bg-white/10 rounded-lg p-3">
                  <p className="text-white/60 text-[13px] font-bold ">Active Users</p>
                  <p className="text-xl font-bold">{leaderboard.length}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <NewDiscussionModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        onSuccess={fetchData}
      />
    </div>
  );
}
