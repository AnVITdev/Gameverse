// Hệ thống quản lý phân bổ tài nguyên — logic thuần: phân bổ, phân bổ lại (preempt), giải phóng, hàng đợi.
export type Priority = 'critical' | 'high' | 'normal' | 'low';
export const PRIORITY_RANK: Record<Priority, number> = { critical: 0, high: 1, normal: 2, low: 3 };

export type ResourceStatus = 'available' | 'allocated' | 'in-use' | 'released';
export type RequestStatus = 'pending' | 'partially_allocated' | 'allocated' | 'in_use' | 'released' | 'rejected' | 'cancelled';

export interface Resource {
  id: string;
  type: string;
  quantity: number;
  status: ResourceStatus;
  preemptible: boolean;
  owner: string;
  version: number;
}

export interface Request {
  id: string;
  requester: string;
  type: string;
  quantity: number;
  priority: Priority;
  status: RequestStatus;
  createdAt: number;
  allocatedQty: number;
}

export interface Allocation {
  id: string;
  requestId: string;
  resourceId: string;
  quantity: number;
  priority: Priority;
  preemptible: boolean;
  allocatedAt: number;
  releasedAt?: number;
}

export interface AllocState {
  resources: Resource[];
  requests: Request[];
  allocations: Allocation[];
  pool: Record<string, number>;
  clock: number;
  seq: number;
}

export function newState(): AllocState {
  return { resources: [], requests: [], allocations: [], pool: {}, clock: 0, seq: 0 };
}

export function nextId(s: AllocState, prefix: string): string {
  s.seq++;
  return `${prefix}-${s.seq}`;
}

export function addResource(s: AllocState, type: string, quantity: number, preemptible = true, owner = 'system'): Resource {
  const r: Resource = { id: nextId(s, 'res'), type, quantity, status: 'available', preemptible, owner, version: 0 };
  s.resources.push(r);
  s.pool[type] = (s.pool[type] ?? 0) + quantity;
  return r;
}

export function createRequest(s: AllocState, requester: string, type: string, quantity: number, priority: Priority = 'normal'): Request {
  const r: Request = { id: nextId(s, 'req'), requester, type, quantity, priority, status: 'pending', createdAt: s.clock, allocatedQty: 0 };
  s.requests.push(r);
  s.clock++;
  processQueue(s);
  return r;
}

function availableQty(s: AllocState, type: string): number {
  return s.pool[type] ?? 0;
}

function remaining(req: Request): number {
  return req.quantity - req.allocatedQty;
}

function tryAllocate(s: AllocState, req: Request): void {
  if (req.status === 'allocated' || req.status === 'cancelled' || req.status === 'rejected') return;
  const rem = remaining(req);
  if (rem <= 0) { req.status = 'allocated'; return; }
  const type = req.type;
  let avail = availableQty(s, type);
  // preempt lower priority allocations if needed
  if (avail < rem) {
    const deficit = rem - avail;
    const candidates = s.allocations
      .filter((a) => !a.releasedAt && a.resourceId === type && PRIORITY_RANK[a.priority] > PRIORITY_RANK[req.priority] && a.preemptible)
      .sort((a, b) => (PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]) || (a.allocatedAt - b.allocatedAt));
    let freed = 0;
    for (const c of candidates) {
      if (freed >= deficit) break;
      // release this allocation fully
      c.releasedAt = s.clock;
      s.pool[type] = (s.pool[type] ?? 0) + c.quantity;
      // update owning request allocatedQty
      const ownerReq = s.requests.find((r) => r.id === c.requestId);
      if (ownerReq) {
        ownerReq.allocatedQty = Math.max(0, ownerReq.allocatedQty - c.quantity);
        if (ownerReq.allocatedQty < ownerReq.quantity) ownerReq.status = 'partially_allocated';
      }
      freed += c.quantity;
    }
    avail = availableQty(s, type);
  }
  const take = Math.min(avail, rem);
  if (take > 0) {
    s.pool[type] = (s.pool[type] ?? 0) - take;
    s.allocations.push({
      id: nextId(s, 'alloc'),
      requestId: req.id,
      resourceId: type,
      quantity: take,
      priority: req.priority,
      preemptible: true,
      allocatedAt: s.clock,
    });
    req.allocatedQty += take;
  }
  if (req.allocatedQty >= req.quantity) {
    req.status = 'allocated';
  } else if (req.allocatedQty > 0) {
    req.status = 'partially_allocated';
  } else {
    req.status = 'pending';
  }
}

export function processQueue(s: AllocState): void {
  // repeat until stable
  let changed = true;
  let guard = 0;
  while (changed && guard < 100) {
    guard++;
    changed = false;
    const pending = s.requests
      .filter((r) => r.status === 'pending' || r.status === 'partially_allocated')
      .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.createdAt - b.createdAt);
    for (const r of pending) {
      const before = r.allocatedQty;
      tryAllocate(s, r);
      if (r.allocatedQty !== before || r.status !== 'pending') changed = true;
    }
  }
}

export function releaseAllocation(s: AllocState, allocationId: string, qty?: number): boolean {
  const a = s.allocations.find((x) => x.id === allocationId && !x.releasedAt);
  if (!a) return false;
  const releaseQty = qty && qty > 0 && qty < a.quantity ? qty : a.quantity;
  // return to pool
  s.pool[a.resourceId] = (s.pool[a.resourceId] ?? 0) + releaseQty;
  a.quantity -= releaseQty;
  const ownerReq = s.requests.find((r) => r.id === a.requestId);
  if (ownerReq) {
    ownerReq.allocatedQty = Math.max(0, ownerReq.allocatedQty - releaseQty);
  }
  if (a.quantity <= 0) {
    a.releasedAt = s.clock;
  }
  s.clock++;
  processQueue(s);
  return true;
}

export function cancelRequest(s: AllocState, requestId: string): boolean {
  const r = s.requests.find((x) => x.id === requestId);
  if (!r) return false;
  // release all its allocations
  for (const a of [...s.allocations]) {
    if (a.requestId === requestId && !a.releasedAt) {
      releaseAllocation(s, a.id);
    }
  }
  r.status = 'cancelled';
  processQueue(s);
  return true;
}

export function poolQty(s: AllocState, type: string): number {
  return s.pool[type] ?? 0;
}

export function totalAllocated(s: AllocState, type: string): number {
  return s.allocations.filter((a) => !a.releasedAt && a.resourceId === type).reduce((acc, a) => acc + a.quantity, 0);
}
