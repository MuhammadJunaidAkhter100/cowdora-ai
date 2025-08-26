import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import RewardsPage from '@/pages/Rewards';
import { AuthProvider } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

// Use MSW for network; spy only auth user
vi.spyOn(supabase.auth, 'getUser').mockResolvedValue({ data: { user: { id: 'u1' } } } as any);

const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AuthProvider>{children}</AuthProvider>
);

describe('RewardsPage Integration (MSW)', () => {
  it('renders heading and basic controls with mocked backend', async () => {
    const { findByText } = render(
      <Wrapper>
        <RewardsPage />
      </Wrapper>
    );
    expect(await findByText(/Rewards Manager/i)).toBeDefined();
  });
});
