import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

export default function ProtectedRoute({ children, pageContext }) {
  const [isAuthenticated, setIsAuthenticated] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const isAuth = await base44.auth.isAuthenticated();
        setIsAuthenticated(isAuth);
        
        // If not authenticated and not on login/brand page, redirect to login
        if (!isAuth && !['Login', 'Brand'].includes(pageContext?.currentPageName)) {
          window.location.href = '/login';
        }
      } catch (err) {
        console.error('Auth check error:', err);
        setIsAuthenticated(false);
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, [pageContext?.currentPageName]);

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#2DD4BF] to-[#14B8A6] mx-auto mb-4 animate-pulse" />
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Not authenticated
  if (!isAuthenticated && !['Login', 'Brand'].includes(pageContext?.currentPageName)) {
    return null; // Will redirect in useEffect
  }

  return children;
}