import { Card, CardContent } from "@/components/ui/card";

export function StudySkeleton() {
  return (
    <div className="space-y-6 p-6 max-w-4xl mx-auto animate-pulse">
      {/* Navigation header skeleton */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-64 bg-muted rounded" />
          <div className="h-4 w-48 bg-muted rounded" />
        </div>
        <div className="h-20 w-48 bg-muted rounded-lg" />
      </div>

      {/* Article button skeleton */}
      <div className="flex gap-2">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-9 w-24 bg-muted rounded-md" />
        ))}
      </div>

      {/* Content skeleton */}
      <Card>
        <CardContent className="p-8 space-y-4">
          <div className="h-6 w-3/4 bg-muted rounded" />
          <div className="h-4 w-full bg-muted rounded" />
          <div className="h-4 w-5/6 bg-muted rounded" />
          <div className="h-4 w-4/6 bg-muted rounded" />
          <div className="h-4 w-full bg-muted rounded" />
          <div className="h-4 w-3/4 bg-muted rounded" />
        </CardContent>
      </Card>

      {/* Chapter cards skeleton */}
      <div className="grid gap-4 md:grid-cols-2">
        {[...Array(2)].map((_, i) => (
          <Card key={i}>
            <CardContent className="p-6 space-y-3">
              <div className="h-5 w-40 bg-muted rounded" />
              <div className="h-4 w-32 bg-muted rounded" />
              <div className="h-2 w-full bg-muted rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
