import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

vi.mock('@/integrations/supabase/client', () => {
  return {
    supabase: {
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: 'u1' } } })) },
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(async () => ({ data: { id: 's1' } })),
        eq: vi.fn().mockReturnThis(),
      })),
    },
  };
});

import { AuthProvider, useAuth } from '@/contexts/AuthContext';

const Consumer: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <div>loading</div>;
  return <div>uid:{user?.id}</div>;
};

describe('AuthProvider', () => {
  it('provides user context without crashing', async () => {
    const { findByText } = render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );
    expect(await findByText(/uid:/i)).toBeDefined();
  });
});
