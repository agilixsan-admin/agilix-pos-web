import { useOutlets } from './queries';

/** True once the outlet list has loaded and the tenant has no outlet at all. */
export const useHasNoOutlet = (): boolean => {
  const { data, isSuccess } = useOutlets();
  return isSuccess && Array.isArray(data) && data.length === 0;
};
