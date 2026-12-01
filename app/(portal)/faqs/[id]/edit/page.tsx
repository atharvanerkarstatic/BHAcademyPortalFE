"use client";

import { useParams } from "next/navigation";
import { FaqForm } from "@/features/faqs/components/faq-form";

export default function EditFaqPage() {
  const params = useParams<{ id: string }>();
  const rawId = params?.id;
  const faqId = Array.isArray(rawId) ? rawId[0] : rawId;

  return <FaqForm mode="edit" faqId={faqId} />;
}
