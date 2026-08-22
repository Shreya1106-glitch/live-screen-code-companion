/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SampleCodeFeed } from '../types';

export const SAMPLE_CODE_FEEDS: SampleCodeFeed[] = [
  {
    id: 'react-unhandled-null',
    title: 'React Unhandled Null Dereference',
    language: 'TypeScript / React',
    filename: 'UserProfile.tsx',
    errorDescription: 'Line 28 throws TypeError: Cannot read properties of undefined (reading "avatarUrl")',
    code: `import React, { useState, useEffect } from 'react';

interface User {
  id: string;
  name: string;
  settings?: {
    avatarUrl?: string;
    theme: string;
  };
}

export const UserProfile: React.FC<{ userId: string }> = ({ userId }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(\`/api/users/\${userId}\`)
      .then(res => res.json())
      .then(data => {
        setUser(data);
        setLoading(false);
      });
  }, [userId]);

  if (loading) return <div>Loading profile...</div>;

  // BUG: Unhandled undefined if user.settings is missing
  const avatar = user.settings.avatarUrl || '/default-avatar.png';

  return (
    <div className="profile-card">
      <img src={avatar} alt={user.name} />
      <h2>{user.name}</h2>
    </div>
  );
};`,
  },
  {
    id: 'express-async-unhandled',
    title: 'Node/Express Missing Await & Try-Catch',
    language: 'TypeScript / Node.js',
    filename: 'authController.ts',
    errorDescription: 'Line 14 missing await on bcrypt.compare leading to promise truthy bug',
    code: `import express from 'express';
import bcrypt from 'bcrypt';
import { db } from '../db';

export async function loginHandler(req: express.Request, res: express.Response) {
  const { email, password } = req.body;

  const user = await db.users.findUnique({ where: { email } });
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  // BUG: bcrypt.compare returns Promise<boolean>, without await it is always truthy object!
  const isMatch = bcrypt.compare(password, user.passwordHash);

  if (!isMatch) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = generateToken(user.id);
  res.json({ token, user });
}`,
  },
  {
    id: 'python-off-by-one',
    title: 'Python Array Index Out of Range',
    language: 'Python',
    filename: 'stream_processor.py',
    errorDescription: 'Line 12 IndexError: list index out of range in sliding window loop',
    code: `def calculate_rolling_averages(data_points: list[float], window_size: int = 5) -> list[float]:
    """Calculates rolling window average for real-time telemetry."""
    if not data_points or len(data_points) < window_size:
        return []

    averages = []
    # BUG: Range exceeds array boundaries by window_size
    for i in range(len(data_points)):
        # IndexError when i + window_size > len(data_points)
        window = [data_points[i + j] for j in range(window_size)]
        avg = sum(window) / float(window_size)
        averages.append(avg)

    return averages`,
  },
  {
    id: 'jest-failing-test',
    title: 'Failing Jest Test Suite & Terminal Output',
    language: 'Terminal / Jest',
    filename: 'terminal.log',
    errorDescription: 'FAIL src/__tests__/billing.test.ts - Expected 120, Received NaN',
    code: `● BillingService › calculateInvoiceTotal()

  expect(received).toBe(expected) // Object.is equality

  Expected: 120
  Received: NaN

    24 |   const discount = subtotal * (coupon.discountRate || 0);
  > 25 |   const tax = (subtotal - discount) * taxRate;
       |                                       ^
    26 |   return subtotal - discount + tax;

  at calculateInvoiceTotal (src/services/billing.ts:25:39)
  at Object.<anonymous> (src/__tests__/billing.test.ts:42:18)

Test Suites: 1 failed, 12 passed, 13 total
Tests:       1 failed, 84 passed, 85 total
Snapshots:   0 total
Time:        3.412 s`,
  },
];
