# 前端示例

coding-guide 里规则的配套代码示例。规则以 coding-guide 为准，这里只放写法。

## useMutation 写法

```typescript
export const useCreateItem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateItemRequest) => axiosForBackend.post('/api/items', body).then((r) => r.data),
    retry: false,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['items'] }),
  });
};
```

## 路由懒加载

```tsx
// client/src/app.tsx（主 agent 预填）
import { lazy, Suspense, type ReactNode } from 'react';
import { Skeleton } from '@client/src/components/ui/skeleton';
import HomePage from '@client/src/pages/home';                    // 首屏：静态 import

const UsersPage = lazy(() => import('@client/src/pages/users'));  // 其余页面：懒加载

const PageFallback = () => (
  <div className="space-y-3 p-6">
    <Skeleton className="h-8 w-1/3" />
    <Skeleton className="h-40 w-full" />
  </div>
);
const page = (node: ReactNode) => <Suspense fallback={<PageFallback />}>{node}</Suspense>;

<Route index element={<HomePage />} />                {/* 首屏不加 Suspense */}
<Route path="users" element={page(<UsersPage />)} />
```

## 分享链接

```typescript
import { resolveAppUrl } from '@lark-apaas/client-toolkit/utils/resolveAppUrl';
const shareUrl = resolveAppUrl(`/detail/${id}`); // ✅ 路由路径→完整 URL
const fixedUrl = resolveAppUrl(`${origin}/detail/${id}`); // ✅ 自动修正
resolveAppUrl('https://other-site.com/page'); // ✅ 外部链接原样返回
// ❌ 严禁自行拼接：`${window.location.origin}/detail/${id}`
```

## 加载骨架

```jsx
import { Skeleton } from '@client/src/components/ui/skeleton';

// 与真实卡片列表同构的加载骨架
function ItemListSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-lg border p-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

const { data, isLoading, isError } = useItems();
if (isLoading) return <ItemListSkeleton />;
if (isError) return <ErrorState onRetry={refetch} />;
if (!data?.length) return <EmptyState />;
return <ItemList items={data} />;
```
