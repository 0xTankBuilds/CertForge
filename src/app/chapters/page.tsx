import { StudyPage } from "@/components/study/study-page";
import { ChapterList } from "@/components/study/chapter-list";
import { ErrorBoundary } from "@/components/ui/error-boundary";

export default async function ChaptersPage(props: {
  searchParams: Promise<{ chapterId?: string; topic?: string; q?: string }>;
}) {
  const searchParams = await props.searchParams;

  // If a specific chapter is selected, show the article view
  if (searchParams.chapterId) {
    return (
      <ErrorBoundary>
        <StudyPage
          chapterId={searchParams.chapterId}
          topic={searchParams.topic}
        />
      </ErrorBoundary>
    );
  }

  // Otherwise show the chapter/domain list
  return (
    <ErrorBoundary>
      <ChapterList />
    </ErrorBoundary>
  );
}
