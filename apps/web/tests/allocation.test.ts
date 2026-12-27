import { describe, it, expect } from 'vitest';
import { newState, addResource, createRequest, releaseAllocation, cancelRequest, poolQty, PRIORITY_RANK } from '../src/systems/allocation/logic';

describe('allocation logic', () => {
  it('allocates from pool when enough', () => {
    const s = newState();
    addResource(s, 'cpu', 10);
    const r = createRequest(s, 'u1', 'cpu', 4, 'normal');
    expect(r.status).toBe('allocated');
    expect(r.allocatedQty).toBe(4);
    expect(poolQty(s, 'cpu')).toBe(6);
  });

  it('queues when not enough', () => {
    const s = newState();
    addResource(s, 'cpu', 3);
    const r = createRequest(s, 'u1', 'cpu', 5, 'normal');
    expect(r.allocatedQty).toBe(3);
    expect(r.status).toBe('partially_allocated');
    expect(poolQty(s, 'cpu')).toBe(0);
  });

  it('preempts lower priority allocation', () => {
    const s = newState();
    addResource(s, 'cpu', 10);
    const low = createRequest(s, 'u1', 'cpu', 10, 'low');
    expect(low.status).toBe('allocated');
    expect(poolQty(s, 'cpu')).toBe(0);
    const high = createRequest(s, 'u2', 'cpu', 6, 'high');
    // high should preempt low
    expect(high.allocatedQty).toBe(6);
    expect(high.status).toBe('allocated');
  });

  it('does not preempt same or higher priority', () => {
    const s = newState();
    addResource(s, 'cpu', 5);
    const r1 = createRequest(s, 'u1', 'cpu', 5, 'normal');
    expect(r1.status).toBe('allocated');
    const r2 = createRequest(s, 'u2', 'cpu', 3, 'normal');
    // cannot preempt same priority
    expect(r2.allocatedQty).toBe(0);
    expect(r2.status).toBe('pending');
  });

  it('release returns to pool and processes queue', () => {
    const s = newState();
    addResource(s, 'cpu', 5);
    const r1 = createRequest(s, 'u1', 'cpu', 5, 'normal');
    expect(poolQty(s, 'cpu')).toBe(0);
    // release via allocation id
    const alloc = s.allocations.find((a) => a.requestId === r1.id)!;
    releaseAllocation(s, alloc.id);
    expect(poolQty(s, 'cpu')).toBe(5);
  });

  it('cancel request releases allocations', () => {
    const s = newState();
    addResource(s, 'cpu', 8);
    const r = createRequest(s, 'u1', 'cpu', 8, 'normal');
    expect(poolQty(s, 'cpu')).toBe(0);
    cancelRequest(s, r.id);
    expect(poolQty(s, 'cpu')).toBe(8);
    expect(r.status).toBe('cancelled');
  });
});
