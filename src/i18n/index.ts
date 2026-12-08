import { useStore } from '../store'
import { t as translate, type DictKey } from './dict'

export function useT() {
  const locale = useStore((s) => s.locale)
  const t = (key: DictKey, vars?: Record<string, string | number>) =>
    translate(locale, key, vars)
  return { locale, t }
}
