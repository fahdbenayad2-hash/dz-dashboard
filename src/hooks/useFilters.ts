import { normalizeStatus } from '@/lib/status';
import { useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { matchesAge, parseAgeFilter, type AgeFilter } from '@/lib/actionQueue';
import type { Order, OrderStatus, FilterState } from '@/types';

const STATUSES: OrderStatus[] = ['Confirmed', 'Failed', 'Pending', 'Waiting'];

export function useFilters(orders: Order[]) {
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState<FilterState>(() => ({
    search: params.get('q') ?? '',
    statusFilter: (params.get('status') ?? '').split(',').filter((s): s is OrderStatus => STATUSES.includes(s as OrderStatus)),
    wilayaFilter: params.get('wilaya') ? [params.get('wilaya')!] : [],
    agentFilter: params.get('agent') ? [params.get('agent')!] : [],
    dateRange: null,
    totalMin: null,
    totalMax: null,
  }));

  const ageFilter = parseAgeFilter(params.get('age'));
  const setAgeFilter = useCallback((value: AgeFilter) => {
    setParams(prev => {
      const next = new URLSearchParams(prev);
      if (value === 'recent') next.delete('age'); else next.set('age', value);
      return next;
    }, { replace: true });
  }, [setParams]);

  const [sortKey, setSortKey] = useState<keyof Order | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const urlKeys: Partial<Record<keyof FilterState, string>> = { search: 'q', statusFilter: 'status', wilayaFilter: 'wilaya', agentFilter: 'agent' };
  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    const urlKey = urlKeys[key];
    if (urlKey) setParams(previous => {
      const next = new URLSearchParams(previous);
      const text = Array.isArray(value) ? value.join(',') : String(value ?? '');
      if (text) next.set(urlKey, text); else next.delete(urlKey);
      return next;
    }, { replace: true });
  };

  const toggleSort = useCallback((key: keyof Order) => {
    setSortKey(prev => {
      if (prev === key) {
        setSortDir(d => d === 'asc' ? 'desc' : 'asc');
        return prev;
      }
      setSortDir('asc');
      return key;
    });
  }, []);

  const filteredOrders = useMemo(() => {
    const now = new Date();
    let result = orders.filter(o => matchesAge(o, ageFilter, now));

    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(o =>
        o.customer.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.wilaya.toLowerCase().includes(q) ||
        o.agent.toLowerCase().includes(q) ||
        o.product.toLowerCase().includes(q) ||
        String(o.id).includes(q)
      );
    }

    if (filters.statusFilter.length > 0) {
      result = result.filter(o => filters.statusFilter.some(status => status === normalizeStatus(o.status)));
    }

    if (filters.wilayaFilter.length > 0) {
      result = result.filter(o => filters.wilayaFilter.includes(o.wilaya));
    }

    if (filters.agentFilter.length > 0) {
      result = result.filter(o => filters.agentFilter.includes(o.agent));
    }

    if (filters.dateRange) {
      result = result.filter(o => {
        const d = new Date(o.date);
        return d >= new Date(filters.dateRange!.from) && d <= new Date(filters.dateRange!.to + 'T23:59:59');
      });
    }

    if (filters.totalMin !== null) {
      result = result.filter(o => o.total >= filters.totalMin!);
    }
    if (filters.totalMax !== null) {
      result = result.filter(o => o.total <= filters.totalMax!);
    }

    if (sortKey) {
      result.sort((a, b) => {
        const aVal = a[sortKey];
        const bVal = b[sortKey];
        if (typeof aVal === 'string' && typeof bVal === 'string') {
          return sortDir === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
        }
        return sortDir === 'asc'
          ? (Number(aVal) - Number(bVal))
          : (Number(bVal) - Number(aVal));
      });
    }

    return result;
  }, [orders, filters, sortKey, sortDir, ageFilter]);

  const getUniqueValues = useCallback((key: keyof Order) => {
    return [...new Set(orders.map(o => String(o[key])))]
      .filter(Boolean)
      .sort();
  }, [orders]);

  const uniqueStatuses = useMemo(() => getUniqueValues('status') as OrderStatus[], [getUniqueValues]);
  const uniqueWilayas = useMemo(() => getUniqueValues('wilaya'), [getUniqueValues]);
  const uniqueAgents = useMemo(() => getUniqueValues('agent'), [getUniqueValues]);

  return {
    filters, updateFilter, sortKey, sortDir, toggleSort, ageFilter, setAgeFilter,
    filteredOrders, uniqueStatuses, uniqueWilayas, uniqueAgents,
  };
}
