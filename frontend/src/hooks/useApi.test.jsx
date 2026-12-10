import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useApi } from './useApi.js';

describe('useApi Hook Tests', () => {
  it('should initially have loading state', () => {
    const loader = vi.fn(() => new Promise(() => {}));

    const { result } = renderHook(() => useApi(loader));

    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it('should load data successfully', async () => {
    const mockData = [{ id: 1, name: 'Paracetamol' }];
    const loader = vi.fn().mockResolvedValue(mockData);

    const { result } = renderHook(() => useApi(loader));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.data).toEqual(mockData);
    expect(result.current.error).toBeNull();
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('should handle API errors', async () => {
    const loader = vi.fn().mockRejectedValue(
      new Error('Server unavailable')
    );

    const { result } = renderHook(() => useApi(loader));

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBe('Server unavailable');
    expect(result.current.data).toBeNull();
  });

  it('should reload data when reload is called', async () => {
    const loader = vi.fn()
      .mockResolvedValueOnce([{ id: 1 }])
      .mockResolvedValueOnce([{ id: 1 }, { id: 2 }]);

    const { result } = renderHook(() => useApi(loader));

    await waitFor(() => {
      expect(result.current.data).toEqual([{ id: 1 }]);
    });

    await act(async () => {
      await result.current.reload();
    });

    expect(result.current.data).toEqual([
      { id: 1 },
      { id: 2 },
    ]);

    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('should clear previous error when reloading successfully', async () => {
    const loader = vi.fn()
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce([{ id: 1 }]);

    const { result } = renderHook(() => useApi(loader));

    await waitFor(() => {
      expect(result.current.error).toBe('Network error');
    });

    await act(async () => {
      await result.current.reload();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.data).toEqual([{ id: 1 }]);
    expect(result.current.loading).toBe(false);
  });

  it('should reload when dependencies change', async () => {
    const loader = vi.fn()
      .mockResolvedValueOnce('Hospital 1')
      .mockResolvedValueOnce('Hospital 2');

    const { result, rerender } = renderHook(
      ({ hospitalId }) => useApi(loader, [hospitalId]),
      {
        initialProps: { hospitalId: 1 },
      }
    );

    await waitFor(() => {
      expect(result.current.data).toBe('Hospital 1');
    });

    rerender({ hospitalId: 2 });

    await waitFor(() => {
      expect(result.current.data).toBe('Hospital 2');
    });

    expect(loader).toHaveBeenCalledTimes(2);
  });
});