"use client";

import { useParams } from "next/navigation";
import { CourseForm } from "@/features/courses/components/course-form";

export default function EditCoursePage() {
  const params = useParams<{ id: string }>();
  const rawId = params?.id;
  const courseId = Array.isArray(rawId) ? rawId[0] : rawId;

  return <CourseForm mode="edit" courseId={courseId} />;
}
