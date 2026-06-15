import { getCurrentOrg } from "@/lib/auth";
import { listArticles } from "@/lib/queries";
import { PageHeader } from "@/components/page-header";
import { ArticleEditor } from "@/components/article-editor";

export const dynamic = "force-dynamic";

export default async function KnowledgePage() {
  const org = await getCurrentOrg();
  const articles = await listArticles(org.id);

  return (
    <div>
      <PageHeader
        title="Knowledge"
        description="The articles the agent retrieves from and cites when drafting replies."
      />
      <ArticleEditor
        articles={articles.map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          url: a.url,
          tags: a.tags,
          updatedAt: a.updatedAt,
        }))}
      />
    </div>
  );
}
