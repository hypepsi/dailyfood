import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { RecipeDetail } from "@/components/RecipeDetail";
import { requireUser } from "@/lib/session";
import { getRecipe, MAX_PEOPLE } from "@/lib/recipes";

export default async function RecipePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ people?: string }> }) {
  await requireUser();
  const recipe = getRecipe((await params).id);
  if (!recipe) notFound();
  const people = Math.min(MAX_PEOPLE, Math.max(1, Number((await searchParams).people) || 1));
  return (
    <>
      <PageHeader title={recipe.name} backHref="/recipes" />
      <RecipeDetail recipe={recipe} initialPeople={people > 3 ? 3 : people} />
    </>
  );
}
