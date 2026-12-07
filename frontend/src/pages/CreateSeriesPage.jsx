import { useParams, useSearchParams } from "react-router-dom";
import FormLoader from "../components/FormLoader";
import CreateForm from "../components/CreateForm";

export default function CreateSeriesPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const draft = params.get("draft");
  return (
    <div className="page max-w-[1400px]">
      {id ? (
        <FormLoader path={`/series/${id}`}>
          {(data) => (
            <CreateForm
              key={id}
              editId={id}
              initial={{
                name: data.name || "",
                description: data.description || "",
                category: data.category || "",
                platforms: data.platforms || [],
                iconImage: data.iconImage || null,
                tags: Array.isArray(data.tags) ? data.tags.join("，") : data.tags || "",
                sources: data.source ? data.source.split("\n").filter(Boolean) : [""],
                expectedUpdatedAt: data.expectedUpdatedAt || data.updatedAtRaw,
              }}
            />
          )}
        </FormLoader>
      ) : draft ? (
        <FormLoader path={`/drafts/series/${draft}`}>
          {(data) => <CreateForm initial={data.data} draftId={draft} />}
        </FormLoader>
      ) : (
        <CreateForm />
      )}
    </div>
  );
}
