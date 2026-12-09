import { notFound, redirect } from "next/navigation";

const productPages: Record<string, string> = {
  library: "/product-library.html",
  "investment-course": "/investment-course.html",
  "investment-consulting": "/investment-consulting.html",
};

export function generateStaticParams() {
  return Object.keys(productPages).map((slug) => ({ slug }));
}

export default async function ProductDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = productPages[slug];
  if (!page) notFound();
  redirect(page);
}
