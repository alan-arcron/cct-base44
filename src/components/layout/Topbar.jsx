import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Search, Bell, ChevronDown, LogOut, User as UserIcon } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Topbar({ collapsed }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  return (
    <header
      className="fixed top-0 right-0 z-30 flex items-center justify-between px-6 border-b bg-white/80 backdrop-blur-md"
      style={{
        left: collapsed ? 'var(--sidebar-collapsed-width)' : 'var(--sidebar-width)',
        height: 'var(--topbar-height)',
        borderColor: 'var(--cct-border)',
        transition: 'left 0.3s',
      }}
    >
      {/* Left: Search */}
      <div className="flex items-center gap-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--cct-text-muted)]" />
          <input
            type="text"
            placeholder="Search projects, parties, documents..."
            className="pl-10 pr-4 py-1.5 w-80 text-sm bg-[var(--cct-bg)] border border-[var(--cct-border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--cct-teal)]/30 focus:border-[var(--cct-teal)] placeholder:text-[var(--cct-text-muted)]"
          />
        </div>
      </div>

      {/* Right: Notifications + User */}
      <div className="flex items-center gap-3">
        <button className="relative p-2 rounded-lg hover:bg-[var(--cct-bg)] transition-smooth">
          <Bell className="w-4 h-4 text-[var(--cct-text-secondary)]" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[var(--cct-danger)] rounded-full" />
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-[var(--cct-bg)] transition-smooth">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[var(--cct-teal)] to-[var(--cct-purple)] flex items-center justify-center">
                <span className="text-white text-xs font-semibold">
                  {user?.full_name?.[0] || 'U'}
                </span>
              </div>
              <span className="text-sm font-medium text-[var(--cct-text)] max-w-[120px] truncate">
                {user?.full_name || 'User'}
              </span>
              <ChevronDown className="w-3 h-3 text-[var(--cct-text-muted)]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem className="text-sm">
              <UserIcon className="w-4 h-4 mr-2" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-sm text-red-600"
              onClick={() => base44.auth.logout()}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}