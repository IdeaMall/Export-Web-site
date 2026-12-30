import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BaseDiagnosticsService } from '../server/modules/base-diagnostics/base-diagnostics.service.ts';

test('reports an unbound Base without checking connection state', () => {
  const service = new BaseDiagnosticsService({
    isUnbound: () => true,
    isDatabaseConnected: () => {
      assert.fail('an unbound Base has no connection state');
    },
  });

  assert.deepEqual(service.getConnectionStatus(), { bound: false, connected: false });
});

test('reports a bound Base separately from its connection state', () => {
  for (const connected of [true, false]) {
    const service = new BaseDiagnosticsService({
      isUnbound: () => false,
      isDatabaseConnected: () => connected,
    });

    assert.deepEqual(service.getConnectionStatus(), { bound: true, connected });
  }
});
