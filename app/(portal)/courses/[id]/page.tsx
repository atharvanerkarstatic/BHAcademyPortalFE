"use client";

import { useEffect, useState, useTransition, useRef } from "react";
import { useParams, useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  Edit,
  ExternalLink,
  GripVertical,
  ImageIcon,
  Languages,
  List,
  Loader2,
  Pencil,
  Plus,
  Star,
  Trash2,
  Video,
  XCircle,
} from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth-context";
import {
  getCoursesAction,
  getCourseByIdAction,
  deleteCourseAction,
  getCourseVideosAction,
  getCourseVideosByLangAction,
  createCourseVideoAction,
  updateSingleVideoAction,
  deleteCourseVideoAction,
  getCourseQuizzesAction,
  createQuizAction,
  updateQuizAction,
  deleteQuizAction,
  toggleQuizStatusAction,
  getCourseTranslationByLanguageAction,
  updateCourseTranslationAction,
  importCourseTranslationsAction,
  importCourseVideosAction,
  importCourseQuizzesAction,
  type CourseVideoItem,
  type CourseQuizItem,
  type CreateQuizPayload,
  type CourseImportResponse,
} from "@/features/courses/action";
import { uploadMediaAction, getSampleImportAction } from "@/features/accounts/action";
import { validateImageFile } from "@/lib/validations";
import { LanguageSelect } from "@/features/languages/components/language-select";
import { LanguageReferenceDialog } from "@/features/languages/components/language-reference-dialog";
import { getAllLanguagesAction } from "@/features/languages/action";
import type { LanguageItem } from "@/features/languages/types";
import type { CourseItem } from "@/features/courses/types";
import { cn } from "@/lib/utils";

// Course Language row definition
type CourseLangRow = {
  num: number;
  languageId: string;
  code: string;
  language: string;
  nativeLabel: string;
  nameInLang?: string;
  descriptionInLang?: string;
  durationInLang?: string;
  portalActive: boolean;
  trainingActive: boolean;
  hasTranslation: boolean;
  videosCount: number;
  questionsCount: number;
};

function isEnglishLangItem(lang: { languageCode?: string | null; language?: string | null }): boolean {
  const code = lang.languageCode?.trim().toLowerCase() ?? "";
  const name = lang.language?.trim().toLowerCase() ?? "";
  return code === "en" || name === "english";
}

export default function CourseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = params.id as string;

  const { can } = useAuth();
  const { success, error: toastError } = useToast();

  const [course, setCourse] = useState<CourseItem | null>(null);
  const [fetching, setFetching] = useState(true);

  // Main Page View Mode:
  // - "details" (Course Details sidebar + 4 top tabs: Course Languages, Upload Translations, Upload Videos, Upload Questions)
  // - "translation_form" (Course Details & Course Translation tabs, Translations for <Lang> form)
  // - "videos_view" (Course Details & Course Videos tabs, Videos table + Add Video form)
  // - "questionnaire_view" (Course Details & Course Questionnaire & Interactive Questionnaire tabs + Questions table + Add Question form)
  const [viewMode, setViewMode] = useState<"details" | "translation_form" | "videos_view" | "questionnaire_view">("details");

  // Top tab in "details" mode
  const [activeDetailsTab, setActiveDetailsTab] = useState<"languages" | "translations" | "videos" | "questions">("languages");

  // Available languages list from backend to resolve real backend numeric language IDs
  const [allBackendLanguages, setAllBackendLanguages] = useState<LanguageItem[]>([]);

  // Selected language for sub-views
  const [selectedLangId, setSelectedLangId] = useState<string>("LANG_01");
  const [selectedLangName, setSelectedLangName] = useState<string>("English");
  const [selectedLangCode, setSelectedLangCode] = useState<string>("en");

  // Per-row interactive toggles for Portal and Training (ready for future backend toggle endpoints)
  const [portalToggles, setPortalToggles] = useState<Record<number, boolean>>({});
  const [trainingToggles, setTrainingToggles] = useState<Record<number, boolean>>({});

  // Translation Form State
  const [currentTransData, setCurrentTransData] = useState<Partial<CourseItem> | null>(null);
  const [transCourseName, setTransCourseName] = useState("");
  const [transDescription, setTransDescription] = useState("");
  const [transDuration, setTransDuration] = useState("");
  const [isLoadingTrans, setIsLoadingTrans] = useState(false);
  const [isSavingTrans, setIsSavingTrans] = useState(false);

  // Videos List State
  const [videosList, setVideosList] = useState<CourseVideoItem[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);

  // Add/Edit Video Form State
  const [editingVideoId, setEditingVideoId] = useState<number | string | null>(null);
  const [videoTitle, setVideoTitle] = useState("");
  const [videoYoutubeId, setVideoYoutubeId] = useState("");
  const [videoThumbnail, setVideoThumbnail] = useState("");
  const [videoDuration, setVideoDuration] = useState("");
  const [videoPoints, setVideoPoints] = useState<number>(10);
  const [videoIsQuizPresent, setVideoIsQuizPresent] = useState(false);
  const [videoDesc, setVideoDesc] = useState("");
  const [videoOrder, setVideoOrder] = useState("");
  const [videoStatus, setVideoStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");
  const [isSavingVideo, setIsSavingVideo] = useState(false);

  // Questionnaire active subtab: "standard" | "interactive"
  const [questionnaireSubTab, setQuestionnaireSubTab] = useState<"standard" | "interactive">("standard");

  // Real backend quiz state
  const [quizzesList, setQuizzesList] = useState<CourseQuizItem[]>([]);
  const [togglingQuizId, setTogglingQuizId] = useState<number | string | null>(null);

  const handleToggleQuizStatus = async (
    quizId: number | string | undefined,
    currentStatus?: string
  ) => {
    if (!quizId) return;
    setTogglingQuizId(quizId);
    try {
      const res = await toggleQuizStatusAction(quizId);
      if (res.success) {
        const nextStatus =
          res.data ||
          (currentStatus?.toUpperCase() === "ACTIVE" ? "INACTIVE" : "ACTIVE");
        setQuizzesList((prev) =>
          prev.map((item) =>
            (item.quizId ?? item.id) === quizId
              ? { ...item, status: nextStatus }
              : item
          )
        );
        setInteractiveQuizzesList((prev) =>
          prev.map((item) =>
            (item.quizId ?? item.id) === quizId
              ? { ...item, status: nextStatus }
              : item
          )
        );
        success(res.message || "Status updated successfully");
      } else {
        toastError(res.error || "Failed to update status.");
      }
    } finally {
      setTogglingQuizId(null);
    }
  };
  const [loadingQuizzes, setLoadingQuizzes] = useState(false);
  const [isSavingQuiz, setIsSavingQuiz] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState<number | string | null>(null);

  // Add Questionnaire Question Form State (Standard)
  const [questionText, setQuestionText] = useState("");
  const [opt1, setOpt1] = useState("");
  const [opt2, setOpt2] = useState("");
  const [opt3, setOpt3] = useState("");
  const [opt4, setOpt4] = useState("");
  const [rightAnswer, setRightAnswer] = useState<number>(1);
  const [quizNameInput, setQuizNameInput] = useState("");
  const [quizPointsInput, setQuizPointsInput] = useState<number>(10);
  const [quizVideoIdInput, setQuizVideoIdInput] = useState<string>("");
  const [questionsList, setQuestionsList] = useState<Array<{
    sNo: number;
    question: string;
    options: string[];
    correctIndex: number;
    status: boolean;
  }>>([]);

  // Interactive Questionnaire State (Matches newly attached screenshot)
  const [interactiveQuizzesList, setInteractiveQuizzesList] = useState<CourseQuizItem[]>([]);
  const [loadingInteractiveQuizzes, setLoadingInteractiveQuizzes] = useState(false);
  const [editingInteractiveQuizId, setEditingInteractiveQuizId] = useState<number | string | null>(null);
  const [isSavingInteractiveQuiz, setIsSavingInteractiveQuiz] = useState(false);

  // Form fields for Interactive Questionnaire
  const [interactiveAfterVideo, setInteractiveAfterVideo] = useState("");
  const [interactiveQType, setInteractiveQType] = useState<"True or False" | "Image" | "Pattern" | "Text">("True or False");
  const [interactiveQuestionText, setInteractiveQuestionText] = useState("");
  const [interactiveRightAnswer, setInteractiveRightAnswer] = useState<number>(1);

  // Pattern / Text Options
  const [interactiveOpt1, setInteractiveOpt1] = useState("");
  const [interactiveOpt2, setInteractiveOpt2] = useState("");
  const [interactiveOpt3, setInteractiveOpt3] = useState("");
  const [interactiveOpt4, setInteractiveOpt4] = useState("");

  // Pattern Question Image / Image
  const [patternImageFile, setPatternImageFile] = useState<File | null>(null);
  const [patternImageUrl, setPatternImageUrl] = useState("");

  // Image QType files & urls
  const [imageOpt1File, setImageOpt1File] = useState<File | null>(null);
  const [imageOpt1Url, setImageOpt1Url] = useState("");
  const [imageOpt2File, setImageOpt2File] = useState<File | null>(null);
  const [imageOpt2Url, setImageOpt2Url] = useState("");
  const [imageOpt3File, setImageOpt3File] = useState<File | null>(null);
  const [imageOpt3Url, setImageOpt3Url] = useState("");
  const [imageOpt4File, setImageOpt4File] = useState<File | null>(null);
  const [imageOpt4Url, setImageOpt4Url] = useState("");

  const resetInteractiveForm = () => {
    setEditingInteractiveQuizId(null);
    setInteractiveAfterVideo("");
    setInteractiveQType("True or False");
    setInteractiveQuestionText("");
    setInteractiveRightAnswer(1);
    setInteractiveOpt1("");
    setInteractiveOpt2("");
    setInteractiveOpt3("");
    setInteractiveOpt4("");
    setPatternImageFile(null);
    setPatternImageUrl("");
    setImageOpt1File(null);
    setImageOpt1Url("");
    setImageOpt2File(null);
    setImageOpt2Url("");
    setImageOpt3File(null);
    setImageOpt3Url("");
    setImageOpt4File(null);
    setImageOpt4Url("");
  };

  const [downloadingSample, setDownloadingSample] = useState<string | null>(null);

  // Upload Translations state
  const [uploadCourseId, setUploadCourseId] = useState("");
  const [uploadLangCode, setUploadLangCode] = useState("en");
  const [uploadLangName, setUploadLangName] = useState("English");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isImportingTrans, setIsImportingTrans] = useState(false);

  // Upload Videos state
  const [uploadVideosCourseId, setUploadVideosCourseId] = useState("");
  const [uploadVideosLangCode, setUploadVideosLangCode] = useState("en");
  const [uploadVideosLangName, setUploadVideosLangName] = useState("English");
  const [uploadVideosFile, setUploadVideosFile] = useState<File | null>(null);
  const [isImportingVideos, setIsImportingVideos] = useState(false);

  // Upload Questions state
  const [uploadQuestionsCourseId, setUploadQuestionsCourseId] = useState("");
  const [uploadQuestionsLangCode, setUploadQuestionsLangCode] = useState("en");
  const [uploadQuestionsLangName, setUploadQuestionsLangName] = useState("English");
  const [uploadQuestionsFile, setUploadQuestionsFile] = useState<File | null>(null);
  const [isImportingQuestions, setIsImportingQuestions] = useState(false);

  // File input refs to ensure native DOM file inputs are completely cleared upon upload/cancel
  const transFileInputRef = useRef<HTMLInputElement>(null);
  const videosFileInputRef = useRef<HTMLInputElement>(null);
  const questionsFileInputRef = useRef<HTMLInputElement>(null);

  const resetUploadQuestionsForm = () => {
    setUploadQuestionsFile(null);
    setUploadQuestionsLangCode("en");
    setUploadQuestionsLangName("English");
    if (questionsFileInputRef.current) {
      questionsFileInputRef.current.value = "";
    }
  };

  const resetUploadTranslationsForm = () => {
    setUploadFile(null);
    setUploadLangCode("en");
    setUploadLangName("English");
    if (transFileInputRef.current) {
      transFileInputRef.current.value = "";
    }
  };

  const resetUploadVideosForm = () => {
    setUploadVideosFile(null);
    setUploadVideosLangCode("en");
    setUploadVideosLangName("English");
    if (videosFileInputRef.current) {
      videosFileInputRef.current.value = "";
    }
  };

  const resetTranslationForm = () => {
    setTransCourseName("");
    setTransDescription("");
    setTransDuration("");
    setCurrentTransData(null);
  };

  const resetQuestionForm = () => {
    setEditingQuizId(null);
    setQuestionText("");
    setOpt1("");
    setOpt2("");
    setOpt3("");
    setOpt4("");
    setRightAnswer(1);
    setQuizNameInput("");
    setQuizVideoIdInput("");
  };

  // Import Dialog State
  const [importResult, setImportResult] = useState<CourseImportResponse | null>(null);
  const [importDialogTitle, setImportDialogTitle] = useState("Import Validation Issues");
  const [importDialogDesc, setImportDialogDesc] = useState("Some rows in your file could not be processed due to validation or mapping issues.");
  const [errorDialogOpen, setErrorDialogOpen] = useState(false);
  const [langRefDialogOpen, setLangRefDialogOpen] = useState(false);

  const handleDownloadCourseSample = async (type: "COURSE_TRANSLATIONS" | "COURSE_VIDEOS" | "QUIZ") => {
    setDownloadingSample(type);
    try {
      const res = await getSampleImportAction(type);
      if (res.success && res.data) {
        const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = res.filename || `${type.toLowerCase()}_sample.csv`;
        a.click();
        URL.revokeObjectURL(url);
        success("Sample template downloaded successfully!");
      } else {
        toastError(res.error || "Failed to download sample file");
      }
    } catch {
      toastError("Failed to download sample file");
    } finally {
      setDownloadingSample(null);
    }
  };

  // Delete modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Permissions
  const canUpdate = can("courses.update");
  const canDelete = can("courses.delete");
  const canImportTranslations = can("courses.import") || can("courses.update");
  // Explicitly require videos permissions (videos.view, videos.read, videos.create, videos.update)
  const canViewVideos = can(["videos.view", "videos.read", "videos.create", "videos.update"]);
  const canCreateVideo = can(["videos.create", "videos.upload"]);
  const canUpdateVideo = can("videos.update");
  const canDeleteVideo = can("videos.delete");
  const canManageVideos = canCreateVideo || canUpdateVideo || canDeleteVideo;

  // Explicitly require quiz permissions (quizzes.read, quizzes.view, quizzes.create, quizzes.update)
  const canViewQuestions = can(["quizzes.read", "quizzes.view", "quizzes.create", "quizzes.update"]);
  const canCreateQuiz = can("quizzes.create");
  const canUpdateQuiz = can("quizzes.update");
  const canDeleteQuiz = can("quizzes.delete");
  const canManageQuestions = canCreateQuiz || canUpdateQuiz || canDeleteQuiz;

  // Listen for browser navigation (popstate/pageshow) and route cleanup so no cached tabs persist
  useEffect(() => {
    const handleReset = () => {
      setViewMode("details");
      setActiveDetailsTab("languages");
      setQuestionnaireSubTab("standard");
      resetUploadQuestionsForm();
      resetUploadTranslationsForm();
      resetUploadVideosForm();
      resetTranslationForm();
      resetQuestionForm();
      resetVideoForm();
    };

    window.addEventListener("popstate", handleReset);
    window.addEventListener("pageshow", handleReset);
    return () => {
      window.removeEventListener("popstate", handleReset);
      window.removeEventListener("pageshow", handleReset);
      handleReset();
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    setFetching(true);
    setViewMode("details");
    setActiveDetailsTab("languages");
    setQuestionnaireSubTab("standard");
    resetVideoForm();

    Promise.all([getAllLanguagesAction(), getCourseByIdAction(id)])
      .then(([langRes, courseRes]) => {
        if (!mounted) return;

        let langsList: LanguageItem[] = [];
        if (langRes.success && langRes.data) {
          langsList = langRes.data;
          setAllBackendLanguages(langsList);
        }

        if (courseRes.success && courseRes.data) {
          const courseData = courseRes.data;

          // If getCourseByIdAction returns a course without `languages` array or empty,
          // fetch from getCoursesAction to retrieve the full languages array with videoCount/questionCount
          if (!courseData.languages || courseData.languages.length === 0) {
            const searchKey = courseData.courseCode || courseData.courseName;
            getCoursesAction({ search: searchKey, size: 50 }).then((coursesRes: { success: boolean; data?: { content?: CourseItem[] } }) => {
              if (coursesRes.success && coursesRes.data?.content) {
                const matched = coursesRes.data.content.find(
                  (c: CourseItem) =>
                    String(c.id) === String(courseData.id) ||
                    (courseData.courseCode && c.courseCode === courseData.courseCode) ||
                    c.courseName.toLowerCase() === courseData.courseName.toLowerCase()
                );
                if (matched?.languages && matched.languages.length > 0) {
                  setCourse((prev) => (prev ? { ...prev, languages: matched.languages } : prev));
                }
              }
            }).catch(() => {
              // Ignore background fetch error
            });
          }

          setCourse(courseData);

          // Populate default uploadCourseId
          const initialCourseCode = courseData.courseCode || String(courseData.id || id);
          setUploadCourseId(initialCourseCode);
          setUploadVideosCourseId(initialCourseCode);
          setUploadQuestionsCourseId(initialCourseCode);

          // Resolve English backend language ID
          const enLang = langsList.find(
            (l) =>
              (l.languageCode && l.languageCode.toLowerCase() === "en") ||
              (l.language && l.language.toLowerCase() === "english")
          );
          if (enLang?.languageId) {
            setSelectedLangId(String(enLang.languageId));
          }

          // Initialize toggles dynamically from languages/course
          const initialPortal: Record<number, boolean> = {};
          const initialTraining: Record<number, boolean> = {};
          const sortedForToggles = [...langsList].sort((a, b) => {
            const aEn = isEnglishLangItem(a);
            const bEn = isEnglishLangItem(b);
            if (aEn && !bEn) return -1;
            if (!aEn && bEn) return 1;
            return (a.language || "").localeCompare(b.language || "");
          });
          sortedForToggles.forEach((l, idx) => {
            const rowNum = idx + 1;
            const isEn = isEnglishLangItem(l);
            initialPortal[rowNum] = isEn ? courseData.status === "ACTIVE" : false;
            initialTraining[rowNum] = isEn;
          });
          setPortalToggles(initialPortal);
          setTrainingToggles(initialTraining);
        } else {
          toastError(courseRes.error || "Failed to load course details.");
        }
      })
      .catch((err) => {
        console.error("Failed to load course detail:", err);
        toastError("Failed to load course details.");
      })
      .finally(() => {
        if (mounted) setFetching(false);
      });

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Fetch videos whenever entering videos view or changing language
  const fetchVideosForCurrentView = async () => {
    if (!course) return;
    setLoadingVideos(true);
    try {
      const code = selectedLangCode || "en";
      const res = await getCourseVideosByLangAction(course.id, code);
      if (res.success && res.data) {
        setVideosList(res.data);
      } else {
        // Fallback to post endpoint if language endpoint returns error
        const fallback = await getCourseVideosAction({ courseId: course.id, languageId: selectedLangId });
        if (fallback.success && fallback.data) {
          setVideosList(fallback.data);
        }
      }
    } catch (err) {
      console.error("Failed to fetch videos:", err);
    } finally {
      setLoadingVideos(false);
    }
  };

  useEffect(() => {
    if (viewMode === "videos_view" && course) {
      fetchVideosForCurrentView();
    }
  }, [viewMode, selectedLangId, selectedLangCode, course]);

  // Fetch quizzes whenever entering questionnaire view or changing language
  const fetchQuizzesForCurrentView = async () => {
    if (!course) return;
    setLoadingQuizzes(true);
    try {
      const code = selectedLangCode || "en";
      const res = await getCourseQuizzesAction(course.id, code);
      if (res.success && res.data) {
        setQuizzesList(res.data);
      } else {
        setQuizzesList([]);
      }
    } catch (err) {
      console.error("Failed to fetch quizzes:", err);
      setQuizzesList([]);
    } finally {
      setLoadingQuizzes(false);
    }
  };

  // Fetch interactive quizzes
  const fetchInteractiveQuizzesForCurrentView = async () => {
    if (!course) return;
    setLoadingInteractiveQuizzes(true);
    try {
      const code = selectedLangCode || "en";
      const res = await getCourseQuizzesAction(course.id, code, "interactive");
      if (res.success && res.data) {
        setInteractiveQuizzesList(res.data);
      } else {
        setInteractiveQuizzesList([]);
      }
    } catch (err) {
      console.error("Failed to fetch interactive quizzes:", err);
      setInteractiveQuizzesList([]);
    } finally {
      setLoadingInteractiveQuizzes(false);
    }
  };

  useEffect(() => {
    if (viewMode === "questionnaire_view" && course) {
      fetchQuizzesForCurrentView();
      fetchInteractiveQuizzesForCurrentView();
      fetchVideosForCurrentView();
    }
  }, [viewMode, selectedLangId, selectedLangCode, course]);

  const confirmDelete = async () => {
    if (!course) return;
    setIsDeleting(true);

    const res = await deleteCourseAction(course.id);
    setIsDeleting(false);
    setDeleteModalOpen(false);

    if (res.success) {
      success(res.message || "Course deleted successfully");
      router.push("/courses");
    } else {
      toastError(res.error || "Failed to delete course");
    }
  };

  const fetchTranslationForLanguage = async (courseId: number | string, langCode: string, langName: string) => {
    setIsLoadingTrans(true);
    try {
      const res = await getCourseTranslationByLanguageAction(courseId, langCode);
      if (res.success && res.data) {
        setCurrentTransData(res.data);
        setTransCourseName(res.data.courseName || "");
        setTransDescription(res.data.courseDetails || "");
        setTransDuration(res.data.duration || "");
      } else {
        // Fallback from current course state (translations[] or root English) if not found
        const isEn = langCode.toLowerCase() === "en";
        const matchedTrans = course?.translations?.find(
          (t) => t.languageCode?.trim().toLowerCase() === langCode.toLowerCase()
        );
        setCurrentTransData(course ? { ...course } : null);
        setTransCourseName(matchedTrans?.courseName || (isEn ? course?.courseName || "" : ""));
        setTransDescription(matchedTrans?.courseDetails || (isEn ? course?.courseDetails || "" : ""));
        setTransDuration(matchedTrans?.duration || course?.duration || "");
      }
    } catch (err) {
      console.error("Failed to load translation:", err);
    } finally {
      setIsLoadingTrans(false);
    }
  };

  const handleOpenTranslation = (row: CourseLangRow) => {
    setSelectedLangId(String(row.languageId));
    setSelectedLangName(row.language);
    const code = row.code.toLowerCase();
    setSelectedLangCode(code);

    if (course) {
      fetchTranslationForLanguage(course.id, code, row.language);
    }
    setViewMode("translation_form");
  };

  const handleOpenVideos = (row: CourseLangRow) => {
    if (!canViewVideos) {
      toastError("You do not have permission to view course videos.");
      return;
    }
    resetVideoForm();
    setSelectedLangId(String(row.languageId));
    setSelectedLangName(row.language);
    setSelectedLangCode(row.code.toLowerCase());
    setViewMode("videos_view");
  };

  const handleOpenQuestionnaire = (row: CourseLangRow) => {
    if (!canViewQuestions) {
      toastError("You do not have permission to view course questionnaires.");
      return;
    }
    resetQuestionForm();
    setSelectedLangId(String(row.languageId));
    setSelectedLangName(row.language);
    setSelectedLangCode(row.code.toLowerCase());
    setViewMode("questionnaire_view");
  };

  const handleSaveTranslation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;

    if (!transCourseName.trim()) {
      toastError("Course Name is required");
      return;
    }

    setIsSavingTrans(true);
    try {
      const existingCourseLevel =
        currentTransData?.courseLevel?.trim() || course.courseLevel?.trim() || undefined;
      const payload = {
        language: selectedLangCode,
        courseName: transCourseName.trim(),
        courseDetails: transDescription.trim(),
        ...(existingCourseLevel ? { courseLevel: existingCourseLevel } : {}),
        duration: transDuration || course.duration || "",
      };

      const res = await updateCourseTranslationAction(course.id, payload);

      if (res.success) {
        success(res.message || `Course translation updated successfully`);
        resetTranslationForm();
        setViewMode("details");
        setActiveDetailsTab("languages");
        // Refresh full course data from server so tables and details reflect latest translations
        const fresh = await getCourseByIdAction(id);
        if (fresh.success && fresh.data) {
          setCourse(fresh.data);
        } else if (res.data) {
          setCourse(res.data);
        }
      } else {
        toastError(res.error || "Failed to update course translation.");
      }
    } catch {
      toastError("An unexpected error occurred while saving the translation.");
    } finally {
      setIsSavingTrans(false);
    }
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;
    if (!videoTitle.trim()) {
      toastError("Video Title is required");
      return;
    }
    if (!videoYoutubeId.trim()) {
      toastError("Video URL or YouTube ID is required");
      return;
    }

    setIsSavingVideo(true);
    try {
      const code = selectedLangCode || "en";
      const newSeq = Number(videoOrder) || (videosList.length + 1);
      const payload = {
        sequenceNo: newSeq,
        title: videoTitle.trim(),
        videoUrl: videoYoutubeId.trim(),
        thumbnail: videoThumbnail.trim() || undefined,
        duration: videoDuration.trim() || "10m",
        points: videoPoints || 10,
        isQuizPresent: videoIsQuizPresent,
        status: videoStatus,
        courseId: course.id,
        languageId: code,
      };

      if (editingVideoId) {
        // Edit existing video
        const res = await updateSingleVideoAction(course.id, code, editingVideoId, payload);
        if (res.success) {
          success(res.message || "Video updated successfully!");
          resetVideoForm();
          fetchVideosForCurrentView();
        } else {
          toastError(res.error || "Failed to update video.");
        }
      } else {
        // Create new video
        const res = await createCourseVideoAction(course.id, code, payload);
        if (res.success) {
          success(res.message || "Video added successfully!");
          resetVideoForm();
          fetchVideosForCurrentView();
        } else {
          toastError(res.error || "Failed to add video.");
        }
      }
    } catch (err) {
      console.error("Error saving video:", err);
      toastError("An unexpected error occurred while saving the video.");
    } finally {
      setIsSavingVideo(false);
    }
  };

  const resetVideoForm = () => {
    setEditingVideoId(null);
    setVideoTitle("");
    setVideoYoutubeId("");
    setVideoThumbnail("");
    setVideoDuration("");
    setVideoPoints(10);
    setVideoIsQuizPresent(false);
    setVideoDesc("");
    setVideoOrder("");
    setVideoStatus("ACTIVE");
  };

  const handleDeleteVideo = async (videoId: number | string) => {
    if (!window.confirm("Are you sure you want to delete this video?")) {
      return;
    }
    try {
      const res = await deleteCourseVideoAction(videoId, course?.id);
      if (res.success) {
        success(res.message || "Video deleted successfully");
        setVideosList((prev) => prev.filter((v) => (v.id || v.videoId) !== videoId));
      } else {
        toastError(res.error || "Failed to delete video");
      }
    } catch (err) {
      console.error("Failed to delete video:", err);
      toastError("An error occurred while deleting the video");
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;

    if (!questionText.trim()) {
      toastError("Question is required");
      return;
    }
    if (!opt1.trim() || !opt2.trim() || !opt3.trim() || !opt4.trim()) {
      toastError("All 4 answer options are required");
      return;
    }

    // Resolve backend numeric language ID matching whichever language is selected
    let numericLangId: number = 1;

    // 1. Check if selectedLangId is already a valid numeric ID from backend
    if (selectedLangId && !isNaN(Number(selectedLangId)) && Number(selectedLangId) > 0) {
      numericLangId = Number(selectedLangId);
    } else {
      // 2. Look up in allBackendLanguages fetched directly from /v1/languages API
      const backendLang = allBackendLanguages.find(
        (bl) =>
          (bl.languageCode && bl.languageCode.toLowerCase() === selectedLangCode.toLowerCase()) ||
          (bl.language && bl.language.toLowerCase() === selectedLangName.toLowerCase()) ||
          String(bl.languageId) === String(selectedLangId)
      );

      if (backendLang && !isNaN(Number(backendLang.languageId))) {
        numericLangId = Number(backendLang.languageId);
      } else {
        // 3. Look up in course.languages if populated from API
        const courseLang = course.languages?.find(
          (cl) =>
            (cl.languageCode && cl.languageCode.toLowerCase() === selectedLangCode.toLowerCase()) ||
            (cl.language && cl.language.toLowerCase() === selectedLangName.toLowerCase())
        );

        if (courseLang && !isNaN(Number(courseLang.languageId))) {
          numericLangId = Number(courseLang.languageId);
        } else {
          // 4. Fallback matching via course.translations
          const transLang = course.translations?.find(
            (t) =>
              String(t.languageId) === String(selectedLangId) ||
              (t.languageCode && t.languageCode.toLowerCase() === selectedLangCode.toLowerCase()) ||
              (t.language && t.language.toLowerCase() === selectedLangName.toLowerCase())
          );
          if (transLang && !isNaN(Number(transLang.languageId))) {
            numericLangId = Number(transLang.languageId);
          }
        }
      }
    }

    const payload: CreateQuizPayload = {
      question: questionText.trim(),
      answer1: opt1.trim(),
      answer2: opt2.trim(),
      answer3: opt3.trim(),
      answer4: opt4.trim(),
      quizName: course.courseName || "Course Quiz",
      questionType: "MCQ",
      answer1Desc: "",
      answer2Desc: "",
      answer3Desc: "",
      answer4Desc: "",
      answer1Url: "",
      answer2Url: "",
      answer3Url: "",
      answer4Url: "",
      correctAnswer: `answer${rightAnswer}`,
      points: 10,
      assessmentFlag: true,
      quizId: `QUIZ_${course.id}_${Date.now()}`,
      questionImageUrl: "",
      status: "ACTIVE",
      courseId: course.id,
      videoId: null,
      languageId: numericLangId,
    };

    setIsSavingQuiz(true);
    try {
      if (editingQuizId) {
        const res = await updateQuizAction(editingQuizId, payload);
        if (res.success) {
          success(res.message || "Question updated successfully!");
          resetQuestionForm();
          fetchQuizzesForCurrentView();
        } else {
          toastError(res.error || "Failed to update question");
        }
      } else {
        const res = await createQuizAction(payload);
        if (res.success) {
          success(res.message || "Question created successfully!");
          resetQuestionForm();
          fetchQuizzesForCurrentView();
          getCourseByIdAction(id).then((fresh) => {
            if (fresh.success && fresh.data) {
              setCourse(fresh.data);
            }
          });
        } else {
          toastError(res.error || "Failed to create question");
        }
      }
    } catch (err) {
      console.error("Failed to save quiz question:", err);
      toastError("An unexpected error occurred while saving question");
    } finally {
      setIsSavingQuiz(false);
    }
  };

  const handleDeleteQuiz = async (quizId: number | string) => {
    if (!window.confirm("Are you sure you want to delete this quiz question?")) {
      return;
    }
    try {
      const res = await deleteQuizAction(quizId, course?.id);
      if (res.success) {
        success(res.message || "Quiz question deleted successfully");
        setQuizzesList((prev) => prev.filter((q) => (q.quizId || q.id) !== quizId));
        if (editingQuizId === quizId) {
          resetQuestionForm();
        }
        getCourseByIdAction(id).then((fresh) => {
          if (fresh.success && fresh.data) {
            setCourse(fresh.data);
          }
        });
      } else {
        toastError(res.error || "Failed to delete quiz question");
      }
    } catch (err) {
      console.error("Failed to delete quiz question:", err);
      toastError("An error occurred while deleting the quiz question");
    } 
  };

  const uploadQuizImage = async (file: File): Promise<string | null> => {
    const check = validateImageFile(file);
    if (!check.valid) {
      toastError(check.error || "Invalid image file");
      return null;
    }
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("path", `quiz_media_${course?.id}_${Date.now()}`);
      const res = await uploadMediaAction(formData);
      if (res.success && res.data) {
        return res.data;
      } else {
        toastError(res.error || "Failed to upload image");
        return null;
      }
    } catch (err) {
      console.error("Image upload exception:", err);
      toastError("Failed to upload image file");
      return null;
    }
  };

  const handleSaveInteractiveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course) return;

    if (!interactiveQuestionText.trim()) {
      toastError("Question text is required");
      return;
    }

    // Resolve numeric language ID
    let numericLangId: number = 1;
    if (selectedLangId && !isNaN(Number(selectedLangId)) && Number(selectedLangId) > 0) {
      numericLangId = Number(selectedLangId);
    } else {
      const backendLang = allBackendLanguages.find(
        (bl) =>
          (bl.languageCode && bl.languageCode.toLowerCase() === selectedLangCode.toLowerCase()) ||
          (bl.language && bl.language.toLowerCase() === selectedLangName.toLowerCase()) ||
          String(bl.languageId) === String(selectedLangId)
      );
      if (backendLang && !isNaN(Number(backendLang.languageId))) {
        numericLangId = Number(backendLang.languageId);
      } else {
        const transLang = course.translations?.find(
          (t) =>
            String(t.languageId) === String(selectedLangId) ||
            (t.languageCode && t.languageCode.toLowerCase() === selectedLangCode.toLowerCase())
        );
        if (transLang && !isNaN(Number(transLang.languageId))) {
          numericLangId = Number(transLang.languageId);
        }
      }
    }

    setIsSavingInteractiveQuiz(true);
    try {
      let finalAns1 = "";
      let finalAns2 = "";
      let finalAns3 = "";
      let finalAns4 = "";

      let finalAns1Url = "";
      let finalAns2Url = "";
      let finalAns3Url = "";
      let finalAns4Url = "";
      let finalQuestionImageUrl = "";

      if (interactiveQType === "True or False") {
        finalAns1 = "TRUE";
        finalAns2 = "FALSE";
      } else if (interactiveQType === "Image") {
        finalAns1 = "Option 1";
        finalAns2 = "Option 2";
        finalAns3 = "Option 3";
        finalAns4 = "Option 4";

        finalAns1Url = imageOpt1Url;
        if (imageOpt1File) {
          const up = await uploadQuizImage(imageOpt1File);
          if (!up) {
            setIsSavingInteractiveQuiz(false);
            return;
          }
          finalAns1Url = up;
        }

        finalAns2Url = imageOpt2Url;
        if (imageOpt2File) {
          const up = await uploadQuizImage(imageOpt2File);
          if (!up) {
            setIsSavingInteractiveQuiz(false);
            return;
          }
          finalAns2Url = up;
        }

        finalAns3Url = imageOpt3Url;
        if (imageOpt3File) {
          const up = await uploadQuizImage(imageOpt3File);
          if (!up) {
            setIsSavingInteractiveQuiz(false);
            return;
          }
          finalAns3Url = up;
        }

        finalAns4Url = imageOpt4Url;
        if (imageOpt4File) {
          const up = await uploadQuizImage(imageOpt4File);
          if (!up) {
            setIsSavingInteractiveQuiz(false);
            return;
          }
          finalAns4Url = up;
        }

        if (!finalAns1Url && !finalAns2Url && !finalAns3Url && !finalAns4Url) {
          toastError("Please upload at least Option 1 and Option 2 images");
          setIsSavingInteractiveQuiz(false);
          return;
        }
      } else if (interactiveQType === "Pattern") {
        if (!interactiveOpt1.trim() || !interactiveOpt2.trim() || !interactiveOpt3.trim() || !interactiveOpt4.trim()) {
          toastError("All 4 answer options are required for Pattern type");
          setIsSavingInteractiveQuiz(false);
          return;
        }
        finalAns1 = interactiveOpt1.trim();
        finalAns2 = interactiveOpt2.trim();
        finalAns3 = interactiveOpt3.trim();
        finalAns4 = interactiveOpt4.trim();

        finalQuestionImageUrl = patternImageUrl;
        if (patternImageFile) {
          const up = await uploadQuizImage(patternImageFile);
          if (!up) {
            setIsSavingInteractiveQuiz(false);
            return;
          }
          finalQuestionImageUrl = up;
        }
      } else if (interactiveQType === "Text") {
        if (!interactiveOpt1.trim() || !interactiveOpt2.trim() || !interactiveOpt3.trim() || !interactiveOpt4.trim()) {
          toastError("All 4 answer options are required for Text type");
          setIsSavingInteractiveQuiz(false);
          return;
        }
        finalAns1 = interactiveOpt1.trim();
        finalAns2 = interactiveOpt2.trim();
        finalAns3 = interactiveOpt3.trim();
        finalAns4 = interactiveOpt4.trim();
      }

      const payload: CreateQuizPayload = {
        question: interactiveQuestionText.trim(),
        answer1: finalAns1,
        answer2: finalAns2,
        answer3: finalAns3,
        answer4: finalAns4,
        quizName: course.courseName || "Interactive Quiz",
        questionType: interactiveQType === "Text" ? "text" : "MCQ",
        answer1Url: finalAns1Url,
        answer2Url: finalAns2Url,
        answer3Url: finalAns3Url,
        answer4Url: finalAns4Url,
        correctAnswer: `answer${interactiveRightAnswer}`,
        points: 10,
        assessmentFlag: true,
        quizId: `QUIZ_${course.id}_${Date.now()}`,
        questionImageUrl: finalQuestionImageUrl,
        status: "ACTIVE",
        courseId: course.id,
        videoId: interactiveAfterVideo ? Number(interactiveAfterVideo) : null,
        languageId: numericLangId,
      };

      if (editingInteractiveQuizId) {
        const res = await updateQuizAction(editingInteractiveQuizId, payload);
        if (res.success) {
          success(res.message || "Interactive question updated successfully!");
          resetInteractiveForm();
          fetchInteractiveQuizzesForCurrentView();
        } else {
          toastError(res.error || "Failed to update interactive question");
        }
      } else {
        const res = await createQuizAction(payload);
        if (res.success) {
          success(res.message || "Interactive question created successfully!");
          resetInteractiveForm();
          fetchInteractiveQuizzesForCurrentView();
        } else {
          toastError(res.error || "Failed to create interactive question");
        }
      }
    } catch (err) {
      console.error("Interactive quiz save error:", err);
      toastError("Failed to save interactive question");
    } finally {
      setIsSavingInteractiveQuiz(false);
    }
  };

  const handleImportTranslationsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      toastError("Please choose an Excel / CSV file to upload.");
      return;
    }

    const effectiveCourseId = course?.courseCode || (course?.id ? String(course.id) : String(id));
    if (!effectiveCourseId) {
      toastError("Course ID is required.");
      return;
    }

    setIsImportingTrans(true);
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);

      const res = await importCourseTranslationsAction(effectiveCourseId, formData);
      if (res.success) {
        const data = res.data;
        const hasErrors = data && data.errors && data.errors.length > 0;

        if (hasErrors) {
          setImportDialogTitle("Course Translations Import Issues");
          setImportDialogDesc("Some rows in your translation file could not be processed due to validation or mapping issues.");
          setImportResult(data);
          setErrorDialogOpen(true);
          toastError(
            `Import processed with ${data.errors?.length ?? 0} error(s). Please review the errors.`
          );
        } else {
          success(
            res.message ||
              `Course translations imported successfully! (${data?.successCount ?? data?.totalRows ?? 0} rows processed)`
          );
          resetUploadTranslationsForm();
          setActiveDetailsTab("languages");
          setViewMode("details");
          // Reload course details to refresh translation badges / data
          getCourseByIdAction(id).then((fresh) => {
            if (fresh.success && fresh.data) {
              setCourse(fresh.data);
            }
          });
        }
      } else {
        if (res.data && res.data.errors && res.data.errors.length > 0) {
          setImportDialogTitle("Course Translations Import Issues");
          setImportDialogDesc("Some rows in your translation file could not be processed due to validation or mapping issues.");
          setImportResult(res.data);
          setErrorDialogOpen(true);
        }
        toastError(res.error || "Failed to import course translations. Please check file and parameters.");
      }
    } catch {
      toastError("An unexpected error occurred during course translation upload.");
    } finally {
      setIsImportingTrans(false);
    }
  };

  const handleImportVideosSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadVideosFile) {
      toastError("Please choose an Excel / CSV file to upload.");
      return;
    }

    const effectiveCourseId = course?.courseCode || (course?.id ? String(course.id) : String(id));
    if (!effectiveCourseId) {
      toastError("Course ID is required.");
      return;
    }

    setIsImportingVideos(true);
    try {
      const formData = new FormData();
      formData.append("file", uploadVideosFile);

      const res = await importCourseVideosAction(effectiveCourseId, formData);
      if (res.success) {
        const data = res.data;
        const hasErrors = data && data.errors && data.errors.length > 0;

        if (hasErrors) {
          setImportDialogTitle("Course Videos Import Issues");
          setImportDialogDesc("Some rows in your video file could not be processed due to validation or duplicate video issues.");
          setImportResult(data);
          setErrorDialogOpen(true);
          toastError(
            `Import processed with ${data.errors?.length ?? 0} error(s). Please review the errors.`
          );
        } else {
          success(
            res.message ||
              `Course videos imported successfully! (${data?.successCount ?? data?.totalRows ?? 0} rows processed)`
          );
          resetUploadVideosForm();
          setActiveDetailsTab("languages");
          setViewMode("details");
          // Reload course details to refresh video counts / badges
          getCourseByIdAction(id).then((fresh) => {
            if (fresh.success && fresh.data) {
              setCourse(fresh.data);
            }
          });
        }
      } else {
        if (res.data && res.data.errors && res.data.errors.length > 0) {
          setImportDialogTitle("Course Videos Import Issues");
          setImportDialogDesc("Some rows in your video file could not be processed due to validation or duplicate video issues.");
          setImportResult(res.data);
          setErrorDialogOpen(true);
        }
        toastError(res.error || "Failed to import course videos. Please check file and parameters.");
      }
    } catch {
      toastError("An unexpected error occurred during course videos upload.");
    } finally {
      setIsImportingVideos(false);
    }
  };

  const handleImportQuestionsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadQuestionsFile) {
      toastError("Please choose an Excel / CSV file to upload.");
      return;
    }

    const effectiveCourseId = course?.courseCode || (course?.id ? String(course.id) : String(id));
    if (!effectiveCourseId) {
      toastError("Course ID is required.");
      return;
    }

    setIsImportingQuestions(true);
    try {
      const formData = new FormData();
      formData.append("file", uploadQuestionsFile);

      const res = await importCourseQuizzesAction(effectiveCourseId, formData);
      if (res.success) {
        const data = res.data;
        const hasErrors = data && data.errors && data.errors.length > 0;

        if (hasErrors) {
          setImportDialogTitle("Quiz Questions Import Issues");
          setImportDialogDesc("Some rows in your quiz file could not be processed due to validation or mapping issues.");
          setImportResult(data);
          setErrorDialogOpen(true);
          toastError(
            `Import processed with ${data.errors?.length ?? 0} error(s). Please review the errors.`
          );
        } else {
          success(
            res.message ||
              `Quiz questions imported successfully! (${data?.successCount ?? data?.totalRows ?? 0} rows processed)`
          );
          resetUploadQuestionsForm();
          setActiveDetailsTab("languages");
          setViewMode("details");
          // Reload course details to refresh questions count and badges
          getCourseByIdAction(id).then((fresh) => {
            if (fresh.success && fresh.data) {
              setCourse(fresh.data);
            }
          });
          fetchQuizzesForCurrentView();
        }
      } else {
        if (res.data && res.data.errors && res.data.errors.length > 0) {
          setImportDialogTitle("Quiz Questions Import Issues");
          setImportDialogDesc("Some rows in your quiz file could not be processed due to validation or mapping issues.");
          setImportResult(res.data);
          setErrorDialogOpen(true);
        }
        toastError(res.error || "Failed to import quiz questions. Please check file and parameters.");
      }
    } catch {
      toastError("An unexpected error occurred during quiz questions upload.");
    } finally {
      setIsImportingQuestions(false);
    }
  };

  if (fetching) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        <p className="text-sm text-slate-500">Loading course details…</p>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild className="gap-1.5 text-slate-600">
          <Link href="/courses">
            <ArrowLeft className="h-4 w-4" />
            Back to Courses
          </Link>
        </Button>
        <Card className="p-8 text-center text-slate-500">
          Course not found or you do not have permission to view this course.
        </Card>
      </div>
    );
  }

  // Build rows dynamically from backend languages + course translations/languages
  const sortedBackendLanguages = [...allBackendLanguages].sort((a, b) => {
    const aEn = isEnglishLangItem(a);
    const bEn = isEnglishLangItem(b);
    if (aEn && !bEn) return -1;
    if (!aEn && bEn) return 1;
    return (a.language || "").localeCompare(b.language || "");
  });

  const languageRows: CourseLangRow[] = sortedBackendLanguages.map((lang, idx) => {
    const rowNum = idx + 1;
    const isEn = isEnglishLangItem(lang);
    const langIdStr = String(lang.languageId);
    const code = (lang.languageCode || "").trim() || langIdStr;
    const langName = (lang.language || "").trim() || `Language #${langIdStr}`;

    const transItem = course.translations?.find(
      (t) => Number(t.languageId) === Number(lang.languageId)
    );
    const apiLang = course.languages?.find(
      (l) => String(l.languageId) === langIdStr
    );

    const nameInLang = isEn
      ? course.courseName
      : transItem?.courseName ?? undefined;
    const descriptionInLang = isEn
      ? course.courseDetails
      : transItem?.courseDetails ?? undefined;
    const durationInLang = isEn
      ? course.duration ?? undefined
      : transItem?.duration ?? undefined;

    const hasTranslation = Boolean(nameInLang && nameInLang.trim().length > 0) || isEn;

    const rawVideos = isEn
      ? transItem?.videoCount ?? apiLang?.videoCount ?? course.noOfVideos ?? 0
      : transItem?.videoCount ?? apiLang?.videoCount ?? 0;
    const rawQuestions = transItem?.questionCount ?? apiLang?.questionCount ?? 0;

    return {
      num: rowNum,
      languageId: langIdStr,
      code,
      language: langName,
      nativeLabel: langName,
      nameInLang,
      descriptionInLang,
      durationInLang,
      portalActive: portalToggles[rowNum] ?? isEn,
      trainingActive: trainingToggles[rowNum] ?? isEn,
      hasTranslation,
      videosCount: Number(rawVideos) || 0,
      questionsCount: Number(rawQuestions) || 0,
    };
  });

  return (
    <div className="w-full space-y-4 pb-12">
      {/* Top Breadcrumb and Title Bar */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => {
              resetVideoForm();
              setViewMode("details");
              setActiveDetailsTab("languages");
              router.push("/courses");
            }}
            className="text-slate-600"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Course Name: {course.courseName}
          </h1>
        </div>

        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-1.5 text-xs text-slate-500">
            <li>
              <Link href="/dashboard" className="text-blue-600 hover:underline">
                Dashboard
              </Link>
            </li>
            <li>/</li>
            <li>
              <Link
                href="/courses"
                onClick={() => {
                  resetVideoForm();
                  setViewMode("details");
                  setActiveDetailsTab("languages");
                }}
                className="text-blue-600 hover:underline"
              >
                Courses
              </Link>
            </li>
            <li>/</li>
            <li className="text-slate-700 font-medium">Details</li>
          </ol>
        </nav>
      </div>

      {/* Main Grid: Left Column (Constant Course Details) + Right Column (View Modes) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left Column: Course Details Card (Constant) */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-4">
          <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <CardHeader className="border-b px-4 py-3 bg-white">
              <CardTitle className="text-base font-semibold text-slate-900">Course Details</CardTitle>
            </CardHeader>

            <CardContent className="p-4 space-y-4">
              {/* Course Image Preview */}
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
                {course.imageUrl && course.imageUrl.startsWith("http") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={course.imageUrl}
                    alt={course.courseName}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = "none";
                    }}
                  />
                ) : (
                  <ImageIcon className="h-10 w-10 text-slate-400" />
                )}
              </div>

              {/* Title below image */}
              <div className="text-center font-semibold text-slate-800 text-sm border-b pb-3">
                {course.courseName}
              </div>

              {/* Course Meta Info */}
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">Module:</span>
                  <span className="col-span-2 text-slate-600 truncate">{course.courseName}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">Category:</span>
                  <span className="col-span-2 text-slate-600 truncate">
                    {course.categoryName || course.categoryId}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">Course Code:</span>
                  <span className="col-span-2 font-mono text-slate-700">
                    {course.courseCode || "—"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">Course Level:</span>
                  <span className="col-span-2 text-slate-700 font-medium">
                    {course.courseLevel || "—"}
                  </span>
                </div>
              </div>

              {/* Left Action Buttons */}
              <div className="space-y-2 pt-2 border-t">
                {/* {course.status === "ACTIVE" ? (
                  <Button
                    type="button"
                    className="w-full justify-center gap-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white h-8"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Active On Portal
                  </Button>
                ) : (
                  <Button
                    type="button"
                    className="w-full justify-center gap-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white h-8"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Inactive on Portal
                  </Button>
                )} */}

                {/* <Button
                  type="button"
                  className="w-full justify-center gap-1.5 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white h-8"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Inactive in Training
                </Button> */}

                {canUpdate && (
                  <Button
                    type="button"
                    variant="outline"
                    asChild
                    className="w-full justify-center gap-1.5 text-xs font-medium text-blue-600 border-blue-400 hover:bg-blue-50 h-8"
                  >
                    <Link href={`/courses/${course.id}/edit`}>
                      <Edit className="h-3.5 w-3.5" />
                      Edit
                    </Link>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-center gap-1.5 text-xs font-medium text-slate-700 border-slate-300 hover:bg-slate-50 h-8"
                  onClick={() => {
                    const blob = new Blob(
                      [
                        `id,courseName,categoryId\n${course.id},"${course.courseName}","${course.categoryId}"\n`,
                      ],
                      { type: "text/csv;charset=utf-8;" }
                    );
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `course_${course.id}_details.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                    success("Course details downloaded");
                  }}
                >
                  <Download className="h-3.5 w-3.5 text-teal-600" />
                  Download
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Dynamic View Mode */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          {/* ========================================================== */}
          {/* VIEW 1: MAIN DETAILS (Course Languages & Upload Tabs)     */}
          {/* ========================================================== */}
          {viewMode === "details" && (
            <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              {/* Tab Navigation Strip */}
              <div className="flex flex-wrap border-b border-slate-200 bg-slate-50/70 px-2 pt-2 gap-1 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => setActiveDetailsTab("languages")}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs font-medium border-t-2 transition-colors",
                    activeDetailsTab === "languages"
                      ? "border-blue-600 bg-white text-blue-600 shadow-xs font-semibold"
                      : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  )}
                >
                  <List className="h-4 w-4" />
                  Course Languages
                </button>

                {canImportTranslations && (
                  <button
                    type="button"
                    onClick={() => setActiveDetailsTab("translations")}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs font-medium border-t-2 transition-colors",
                      activeDetailsTab === "translations"
                        ? "border-blue-600 bg-white text-blue-600 shadow-xs font-semibold"
                        : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    )}
                  >
                    <List className="h-4 w-4" />
                    Upload Translations
                  </button>
                )}

                {canManageVideos && (
                  <button
                    type="button"
                    onClick={() => setActiveDetailsTab("videos")}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs font-medium border-t-2 transition-colors",
                      activeDetailsTab === "videos"
                        ? "border-blue-600 bg-white text-blue-600 shadow-xs font-semibold"
                        : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    )}
                  >
                    <List className="h-4 w-4" />
                    Upload Videos
                  </button>
                )}

                {canManageQuestions && (
                  <button
                    type="button"
                    onClick={() => setActiveDetailsTab("questions")}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs font-medium border-t-2 transition-colors",
                      activeDetailsTab === "questions"
                        ? "border-blue-600 bg-white text-blue-600 shadow-xs font-semibold"
                        : "border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                    )}
                  >
                    <List className="h-4 w-4" />
                    Upload Questions
                  </button>
                )}
              </div>

              {/* TAB 1: Course Languages Table */}
              {activeDetailsTab === "languages" && (
                <div className="overflow-x-auto p-2 sm:p-4">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-slate-800 font-bold">
                        <th className="py-2.5 px-3 w-8">#</th>
                        <th className="py-2.5 px-3 min-w-40">Language</th>
                        <th className="py-2.5 px-3 text-center">Translation</th>
                        {canViewVideos && <th className="py-2.5 px-3 text-center">Videos</th>}
                        {canViewQuestions && <th className="py-2.5 px-3 text-center">Questionairre</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {languageRows.map((row) => (
                        <tr key={row.num} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-3 text-slate-500 font-mono">{row.num}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-800">
                            <div>
                              <span>{row.nativeLabel}</span>
                              {row.nameInLang && (
                                <p className="text-[11px] text-slate-400 font-normal truncate max-w-xs">
                                  {row.nameInLang}
                                </p>
                              )}
                            </div>
                          </td>

                          {/* Translation: Edit Translation only */}
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => handleOpenTranslation(row)}
                              className="text-xs text-blue-600 hover:underline font-medium"
                            >
                              Edit Translation
                            </button>
                          </td>

                          {/* Videos: View Videos(X) or (Add Now) */}
                          {canViewVideos && (
                            <td className="py-2.5 px-3 text-center">
                              {row.videosCount > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenVideos(row)}
                                  className="text-xs text-blue-600 hover:underline font-medium"
                                >
                                  View Videos({row.videosCount})
                                </button>
                              ) : canManageVideos ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenVideos(row)}
                                  className="text-xs text-rose-500 hover:underline font-medium"
                                >
                                  (Add Now)
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400 font-normal">0</span>
                              )}
                            </td>
                          )}

                          {/* Questionnaire: X Questions or (Add Now) */}
                          {canViewQuestions && (
                            <td className="py-2.5 px-3 text-center">
                              {row.questionsCount > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenQuestionnaire(row)}
                                  className="text-xs text-blue-600 hover:underline font-medium"
                                >
                                  {row.questionsCount} {row.questionsCount === 1 ? "Question" : "Questions"}
                                </button>
                              ) : canManageQuestions ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenQuestionnaire(row)}
                                  className="text-xs text-rose-500 hover:underline font-medium"
                                >
                                  (Add Now)
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400 font-normal">0</span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB 2: Upload Translations */}
              {activeDetailsTab === "translations" && (
                <div className="p-6 space-y-6">
                  <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4 space-y-2 text-xs text-slate-700">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <p className="text-slate-700">
                        Upload a CSV / Excel file with course translations for the selected language.
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setLangRefDialogOpen(true)}
                          className="h-7 text-xs font-medium gap-1.5 border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        >
                          <Languages className="h-3 w-3 text-blue-600" />
                          View Language Codes & IDs
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={downloadingSample === "COURSE_TRANSLATIONS"}
                          onClick={() => handleDownloadCourseSample("COURSE_TRANSLATIONS")}
                          className="h-7 text-xs font-medium gap-1.5 border-blue-200 bg-white text-blue-700 hover:bg-blue-50"
                        >
                          <Download className="h-3 w-3" />
                          {downloadingSample === "COURSE_TRANSLATIONS"
                            ? "Downloading…"
                            : "Download Sample File"}
                        </Button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-800">Columns in Sample File:</span>{" "}
                      <code className="bg-white px-1.5 py-0.5 rounded border border-blue-200 text-blue-800 font-mono">
                        courseName, description, courseLevel, languageCode
                      </code>
                    </p>
                  </div>

                  <form onSubmit={handleImportTranslationsSubmit} className="space-y-5 max-w-2xl">
                    {/* Course ID / Code (Prepopulated, Read-only) */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-3">
                      <Label className="text-xs font-semibold text-slate-700 sm:text-right">
                        Course ID / Code
                      </Label>
                      <div className="sm:col-span-3">
                        <div className="flex h-9 w-full items-center justify-between rounded-md border border-slate-200 bg-slate-100 px-3 text-xs font-mono font-semibold text-slate-800">
                          <span>{course.courseCode || course.id}</span>
                          <span className="text-[11px] font-sans font-normal text-slate-500 truncate max-w-[200px]">({course.courseName})</span>
                        </div>
                      </div>
                    </div>

                    {/* Upload File */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-3">
                      <Label className="text-xs font-semibold text-slate-700 sm:text-right">
                        Upload File (.csv, .xlsx) <span className="text-rose-500">*</span>
                      </Label>
                      <div className="sm:col-span-3">
                        <Input
                          ref={transFileInputRef}
                          type="file"
                          accept=".csv, .xlsx, .xls"
                          onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                          className="h-9 text-xs file:bg-slate-100 file:border-0 file:rounded file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                          required
                        />
                        {uploadFile && (
                          <p className="text-[11px] text-emerald-600 mt-1 font-medium">
                            Selected: {uploadFile.name} ({(uploadFile.size / 1024).toFixed(1)} KB)
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:pl-36 pt-2">
                      <Button
                        type="submit"
                        disabled={isImportingTrans || !uploadFile}
                        className="bg-blue-600 hover:bg-blue-700 text-white min-w-24 h-8 text-xs font-semibold"
                      >
                        {isImportingTrans && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                        Upload Translations
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          resetUploadTranslationsForm();
                          setActiveDetailsTab("languages");
                          setViewMode("details");
                        }}
                        className="h-8 text-xs font-medium uppercase border-slate-300"
                      >
                        CANCEL
                      </Button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 3: Upload Videos */}
              {activeDetailsTab === "videos" && (
                <div className="p-6 space-y-6">
                  <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4 space-y-2 text-xs text-slate-700">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <p className="text-slate-700">
                        Upload a file with video links and metadata for this course.
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setLangRefDialogOpen(true)}
                          className="h-7 text-xs font-medium gap-1.5 border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        >
                          <Languages className="h-3 w-3 text-blue-600" />
                          View Language Codes & IDs
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={downloadingSample === "COURSE_VIDEOS"}
                          onClick={() => handleDownloadCourseSample("COURSE_VIDEOS")}
                          className="h-7 text-xs font-medium gap-1.5 border-blue-200 bg-white text-blue-700 hover:bg-blue-50"
                        >
                          <Download className="h-3 w-3" />
                          {downloadingSample === "COURSE_VIDEOS"
                            ? "Downloading…"
                            : "Download Sample File"}
                        </Button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-800">Columns in Sample File:</span>{" "}
                      <code className="bg-white px-1.5 py-0.5 rounded border border-blue-200 text-blue-800 font-mono">
                        courseId,languageId,title,youtubeId,description,displayOrder,status
                      </code>
                    </p>
                  </div>

                  <form onSubmit={handleImportVideosSubmit} className="space-y-5 max-w-2xl">
                    {/* Course ID / Code (Prepopulated, Read-only) */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-3">
                      <Label className="text-xs font-semibold text-slate-700 sm:text-right">
                        Course ID / Code
                      </Label>
                      <div className="sm:col-span-3">
                        <div className="flex h-9 w-full items-center justify-between rounded-md border border-slate-200 bg-slate-100 px-3 text-xs font-mono font-semibold text-slate-800">
                          <span>{course.courseCode || course.id}</span>
                          <span className="text-[11px] font-sans font-normal text-slate-500 truncate max-w-[200px]">({course.courseName})</span>
                        </div>
                      </div>
                    </div>

                    {/* Upload File */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-3">
                      <Label className="text-xs font-semibold text-slate-700 sm:text-right">
                        Upload File (.csv, .xlsx) <span className="text-rose-500">*</span>
                      </Label>
                      <div className="sm:col-span-3">
                        <Input
                          ref={videosFileInputRef}
                          type="file"
                          accept=".csv, .xlsx, .xls"
                          onChange={(e) => setUploadVideosFile(e.target.files?.[0] || null)}
                          className="h-9 text-xs file:bg-slate-100 file:border-0 file:rounded file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                          required
                        />
                        {uploadVideosFile && (
                          <p className="text-[11px] text-emerald-600 mt-1 font-medium">
                            Selected: {uploadVideosFile.name} ({(uploadVideosFile.size / 1024).toFixed(1)} KB)
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:pl-36 pt-2">
                      <Button
                        type="submit"
                        disabled={isImportingVideos || !uploadVideosFile}
                        className="bg-blue-600 hover:bg-blue-700 text-white min-w-24 h-8 text-xs font-semibold"
                      >
                        {isImportingVideos && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                        Upload Videos
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          resetUploadVideosForm();
                          setActiveDetailsTab("languages");
                          setViewMode("details");
                        }}
                        className="h-8 text-xs font-medium uppercase border-slate-300"
                      >
                        CANCEL
                      </Button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 4: Upload Questions */}
              {activeDetailsTab === "questions" && (
                <div className="p-6 space-y-6">
                  <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4 space-y-2 text-xs text-slate-700">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <p className="text-slate-700">
                        Upload a file with quiz questions and answer options for this course.
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setLangRefDialogOpen(true)}
                          className="h-7 text-xs font-medium gap-1.5 border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        >
                          <Languages className="h-3 w-3 text-blue-600" />
                          View Language Codes & IDs
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={downloadingSample === "QUIZ"}
                          onClick={() => handleDownloadCourseSample("QUIZ")}
                          className="h-7 text-xs font-medium gap-1.5 border-blue-200 bg-white text-blue-700 hover:bg-blue-50"
                        >
                          <Download className="h-3 w-3" />
                          {downloadingSample === "QUIZ"
                            ? "Downloading…"
                            : "Download Sample File"}
                        </Button>
                      </div>
                    </div>
                    {/* <p className="text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-800">Columns in Sample File:</span>{" "}
                      <code className="bg-white px-1.5 py-0.5 rounded border border-blue-200 text-blue-800 font-mono break-all">
                        video_id,question,answer_1,answer_2,answer_3,answer_4,question_type,answer1_url,answer2_url,answer3_url,answer4_url,correct_answer,points,quiz_name,question_image_url,assessmentFlag,courseId,id,isDeleted,languageId,quizId,status
                      </code>
                    </p> */}
                  </div>

                  <form onSubmit={handleImportQuestionsSubmit} className="space-y-5 max-w-2xl">
                    {/* Course ID / Code (Prepopulated, Read-only) */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-3">
                      <Label className="text-xs font-semibold text-slate-700 sm:text-right">
                        Course ID / Code
                      </Label>
                      <div className="sm:col-span-3">
                        <div className="flex h-9 w-full items-center justify-between rounded-md border border-slate-200 bg-slate-100 px-3 text-xs font-mono font-semibold text-slate-800">
                          <span>{course.courseCode || course.id}</span>
                          <span className="text-[11px] font-sans font-normal text-slate-500 truncate max-w-[200px]">({course.courseName})</span>
                        </div>
                      </div>
                    </div>

                    {/* Upload File */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-3">
                      <Label className="text-xs font-semibold text-slate-700 sm:text-right">
                        Upload File (.csv, .xlsx, .xls) <span className="text-rose-500">*</span>
                      </Label>
                      <div className="sm:col-span-3">
                        <Input
                          ref={questionsFileInputRef}
                          type="file"
                          accept=".csv, .xlsx, .xls"
                          onChange={(e) => setUploadQuestionsFile(e.target.files?.[0] || null)}
                          className="h-9 text-xs file:bg-slate-100 file:border-0 file:rounded file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                          required
                        />
                        {uploadQuestionsFile && (
                          <p className="text-[11px] text-emerald-600 mt-1 font-medium">
                            Selected: {uploadQuestionsFile.name} ({(uploadQuestionsFile.size / 1024).toFixed(1)} KB)
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:pl-36 pt-2">
                      <Button
                        type="submit"
                        disabled={isImportingQuestions || !uploadQuestionsFile}
                        className="bg-blue-600 hover:bg-blue-700 text-white min-w-24 h-8 text-xs font-semibold"
                      >
                        {isImportingQuestions && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                        Upload Questions
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          resetUploadQuestionsForm();
                          setActiveDetailsTab("languages");
                          setViewMode("details");
                        }}
                        className="h-8 text-xs font-medium uppercase border-slate-300"
                      >
                        CANCEL
                      </Button>
                    </div>
                  </form>
                </div>
              )}
            </Card>
          )}

      {/* ========================================================== */}
      {/* VIEW 2: COURSE TRANSLATION FORM (Matches Screenshots 1 & 2)*/}
      {/* ========================================================== */}
      {viewMode === "translation_form" && (
        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          {/* Top Tabs: Course Details and Course Translation */}
          <div className="flex border-b border-slate-200 bg-slate-50/70 px-2 pt-2 gap-1 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                resetVideoForm();
                setViewMode("details");
                setActiveDetailsTab("languages");
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs font-medium border-t-2 border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            >
              <List className="h-4 w-4" />
              Course Details
            </button>
            <button
              type="button"
              className="flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs font-semibold border-t-2 border-blue-600 bg-white text-blue-600 shadow-xs"
            >
              <Pencil className="h-4 w-4" />
              Edit Translation
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Language Dropdown Pill with Change option */}
            <div className="flex items-center justify-between flex-wrap gap-3">
              <LanguageSelect
                value={selectedLangCode}
                showCodeOnly
                onChange={(newId, newName, newCode) => {
                  setSelectedLangId(newId);
                  setSelectedLangName(newName);
                  const matched = allBackendLanguages.find(
                    (l) => String(l.languageId) === String(newId) || l.language?.toLowerCase() === newName.toLowerCase()
                  );
                  const code = (newCode || matched?.languageCode || "en").toLowerCase();
                  setSelectedLangCode(code);
                  if (course) {
                    fetchTranslationForLanguage(course.id, code, newName);
                  }
                }}
              />

              {isLoadingTrans && (
                <div className="flex items-center gap-1.5 text-xs text-blue-600 font-medium">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Fetching {selectedLangName} translation…
                </div>
              )}
            </div>

            {/* Heading: Translations for <Language> */}
            <div className="text-center">
              <h2 className="text-2xl font-bold text-slate-800 tracking-tight">
                Translations for {selectedLangName}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Language Code: <span className="font-mono font-semibold text-slate-700 uppercase">{selectedLangCode}</span>
              </p>
            </div>

            {/* Translation Form Inputs */}
            <form onSubmit={handleSaveTranslation} className="mx-auto max-w-2xl space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                <Label htmlFor="trans-courseName" className="text-xs font-bold text-slate-800 sm:text-right">
                  Course Name <span className="text-rose-500">*</span>
                </Label>
                <div className="sm:col-span-3">
                  <Input
                    id="trans-courseName"
                    value={transCourseName}
                    onChange={(e) => setTransCourseName(e.target.value)}
                    placeholder="Course Name"
                    className="h-9 text-xs"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 items-start gap-4">
                <Label htmlFor="trans-description" className="text-xs font-bold text-slate-800 sm:text-right pt-2">
                  Description
                </Label>
                <div className="sm:col-span-3">
                  <Textarea
                    id="trans-description"
                    rows={4}
                    value={transDescription}
                    onChange={(e) => setTransDescription(e.target.value)}
                    placeholder="Description"
                    className="text-xs"
                  />
                </div>
              </div>

              {/* SAVE / CANCEL buttons */}
              <div className="flex items-center justify-center gap-2 pt-4">
                <Button
                  type="submit"
                  disabled={isSavingTrans || isLoadingTrans}
                  className="bg-blue-600 hover:bg-blue-700 text-white min-w-24 h-8 text-xs font-semibold uppercase gap-1.5"
                >
                  {isSavingTrans && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isSavingTrans ? "SAVING…" : "SAVE"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    resetTranslationForm();
                    setActiveDetailsTab("languages");
                    setViewMode("details");
                  }}
                  className="min-w-20 h-8 text-xs font-medium uppercase border-slate-300"
                >
                  CANCEL
                </Button>
              </div>
            </form>
          </div>
        </Card>
      )}

      {/* ========================================================== */}
      {/* VIEW 3: COURSE VIDEOS VIEW (Matches Screenshot 4)          */}
      {/* ========================================================== */}
      {viewMode === "videos_view" && canViewVideos && (
        <div className="space-y-4">
          <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {/* Top Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50/70 px-2 pt-2 gap-1 text-sm font-medium">
              <button
                type="button"
                onClick={() => {
                  resetVideoForm();
                  setViewMode("details");
                  setActiveDetailsTab("languages");
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs font-medium border-t-2 border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              >
                <List className="h-4 w-4" />
                Course Details
              </button>
              <button
                type="button"
                className="flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs font-semibold border-t-2 border-blue-600 bg-white text-blue-600 shadow-xs"
              >
                <Plus className="h-4 w-4" />
                Course Videos
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Videos Specific Language Dropdown Pill */}
              <div className="flex items-center justify-between flex-wrap gap-3">
                <LanguageSelect
                  value={selectedLangCode}
                  showCodeOnly
                  onChange={(newId, newName, newCode) => {
                    resetVideoForm();
                    setSelectedLangId(String(newId));
                    setSelectedLangName(newName);
                    const matched = allBackendLanguages.find(
                      (l) => String(l.languageId) === String(newId) || l.language?.toLowerCase() === newName.toLowerCase()
                    );
                    const code = (newCode || matched?.languageCode || "en").toLowerCase();
                    setSelectedLangCode(code);
                  }}
                />
                <span className="text-xs text-slate-500">
                  Language Code: <strong className="font-mono text-slate-700 uppercase">{selectedLangCode}</strong>
                </span>
              </div>

              <h2 className="text-lg font-bold text-slate-900">
                Videos in {selectedLangName}
              </h2>

              {/* Videos Data Table */}
              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b text-slate-800 font-bold">
                    <tr>
                      <th className="py-2.5 px-3 w-8"></th>
                      <th className="py-2.5 px-3 w-16 font-mono">ID</th>
                      <th className="py-2.5 px-3 min-w-44">Title</th>
                      <th className="py-2.5 px-3 min-w-36">Video URL / YouTube</th>
                      <th className="py-2.5 px-3 text-center">Duration</th>
                      <th className="py-2.5 px-3 text-center">Points</th>
                      <th className="py-2.5 px-3 text-center">Order</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      {canUpdateVideo && <th className="py-2.5 px-3 text-center">Edit</th>}
                      {canDeleteVideo && <th className="py-2.5 px-3 text-center">Delete</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loadingVideos ? (
                      <tr>
                        <td colSpan={canUpdateVideo && canDeleteVideo ? 10 : canUpdateVideo || canDeleteVideo ? 9 : 8} className="p-6 text-center text-slate-400">
                          <Loader2 className="h-5 w-5 animate-spin mx-auto text-blue-600" />
                        </td>
                      </tr>
                    ) : videosList.length === 0 ? (
                      <tr>
                        <td colSpan={canUpdateVideo && canDeleteVideo ? 10 : canUpdateVideo || canDeleteVideo ? 9 : 8} className="p-6 text-center text-slate-400">
                          No videos added yet for {selectedLangName}.
                        </td>
                      </tr>
                    ) : (
                      videosList.map((vid, idx) => (
                        <tr key={vid.id || vid.videoId || idx} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-2 text-slate-400 text-center cursor-move">
                            <GripVertical className="h-4 w-4" />
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{vid.id || vid.videoId || "—"}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-800">
                            <div>{vid.title}</div>
                            {vid.isQuizPresent && (
                              <span className="inline-block mt-0.5 text-[10px] bg-blue-100 text-blue-700 font-semibold px-1.5 py-0.2 rounded">
                                Quiz Included
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 truncate max-w-[200px]" title={vid.videoUrl}>
                            {vid.videoUrl}
                          </td>
                          <td className="py-2.5 px-3 text-center text-slate-600">{vid.duration || "—"}</td>
                          <td className="py-2.5 px-3 text-center font-semibold text-slate-700">{vid.points ?? 10}</td>
                          <td className="py-2.5 px-3 text-center font-mono">{vid.sequenceNo ?? idx + 1}</td>
                          <td className="py-2.5 px-3 text-center">
                            <span className={cn(
                              "inline-block rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                              String(vid.status).toUpperCase() === "ACTIVE"
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-200 text-slate-700"
                            )}>
                              {vid.status || "ACTIVE"}
                            </span>
                          </td>
                          {canUpdateVideo && (
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingVideoId(vid.id || vid.videoId);
                                  setVideoTitle(vid.title || "");
                                  setVideoYoutubeId(vid.videoUrl || "");
                                  setVideoThumbnail(vid.thumbnail || "");
                                  setVideoDuration(vid.duration || "");
                                  setVideoPoints(vid.points ?? 10);
                                  setVideoIsQuizPresent(Boolean(vid.isQuizPresent));
                                  setVideoOrder(String(vid.sequenceNo || ""));
                                  setVideoStatus(
                                    vid.status && String(vid.status).toUpperCase() === "INACTIVE"
                                      ? "INACTIVE"
                                      : "ACTIVE"
                                  );
                                  success(`Editing video: ${vid.title}`);
                                }}
                                className="text-xs text-blue-600 hover:underline font-medium"
                              >
                                Edit
                              </button>
                            </td>
                          )}
                          {canDeleteVideo && (
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteVideo(vid.id || vid.videoId)}
                                className="text-xs text-rose-600 hover:underline font-medium"
                              >
                                Delete
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <p className="text-xs text-blue-600">
                Drag and Drop rows to change the video display order.
              </p>
            </div>
          </Card>

          {/* Add / Edit Video Form Card */}
          {canCreateVideo && (
            <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <CardHeader className="border-b px-6 py-3 bg-white flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-bold text-slate-900">
                    {editingVideoId ? `Edit Video - ${selectedLangName}` : `Add Video - ${selectedLangName}`}
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    {editingVideoId
                      ? "Modify video details and update the record."
                      : `Add a new video in ${selectedLangName} (${selectedLangCode.toUpperCase()}) for this course.`}
                  </CardDescription>
                </div>
                {editingVideoId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={resetVideoForm}
                    className="h-7 text-xs"
                  >
                    + Switch to Add New
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleAddVideo} className="mx-auto max-w-2xl space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="v-title" className="text-xs font-bold text-slate-800 sm:text-right">
                      Title <span className="text-rose-500">*</span>
                    </Label>
                    <div className="sm:col-span-3">
                      <Input
                        id="v-title"
                        value={videoTitle}
                        onChange={(e) => setVideoTitle(e.target.value)}
                        placeholder="Title"
                        className="h-9 text-xs"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="v-url" className="text-xs font-bold text-slate-800 sm:text-right">
                      Video URL / YouTube <span className="text-rose-500">*</span>
                    </Label>
                    <div className="sm:col-span-3">
                      <Input
                        id="v-url"
                        value={videoYoutubeId}
                        onChange={(e) => setVideoYoutubeId(e.target.value)}
                        placeholder="e.g. https://www.youtube.com/watch?v=... or URL"
                        className="h-9 text-xs font-mono"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="v-thumbnail" className="text-xs font-bold text-slate-800 sm:text-right">
                      Thumbnail URL
                    </Label>
                    <div className="sm:col-span-3">
                      <Input
                        id="v-thumbnail"
                        value={videoThumbnail}
                        onChange={(e) => setVideoThumbnail(e.target.value)}
                        placeholder="https://img.youtube.com/vi/.../0.jpg"
                        className="h-9 text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="v-duration" className="text-xs font-bold text-slate-800 sm:text-right">
                      Duration (Minutes)
                    </Label>
                    <div className="sm:col-span-3 space-y-1">
                      <Input
                        id="v-duration"
                        value={videoDuration}
                        type="text"
                        inputMode="decimal"
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "" || /^\d*\.?\d*$/.test(val)) {
                            setVideoDuration(val);
                          }
                        }}
                        placeholder="e.g. 12.5"
                        maxLength={20}
                        className="h-9 text-xs"
                      />
                      <p className="text-[11px] text-slate-500">
                        Enter a decimal number only. Value must be in minutes (e.g. <span className="font-medium text-slate-700">12.5</span>).
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="v-points" className="text-xs font-bold text-slate-800 sm:text-right">
                      Points
                    </Label>
                    <div className="sm:col-span-3">
                      <Input
                        id="v-points"
                        type="number"
                        value={videoPoints}
                        min="0"
                        onChange={(e) => setVideoPoints(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        placeholder="10"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="v-order" className="text-xs font-bold text-slate-800 sm:text-right">
                      Sequence / Order
                    </Label>
                    <div className="sm:col-span-3">
                      <Input
                        id="v-order"
                        value={videoOrder}
                        onChange={(e) => setVideoOrder(e.target.value)}
                        placeholder="Auto-assigned if blank"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label className="text-xs font-bold text-slate-800 sm:text-right">Quiz Present</Label>
                    <div className="sm:col-span-3 flex items-center space-x-2">
                      <Checkbox
                        id="v-quiz"
                        checked={videoIsQuizPresent}
                        onCheckedChange={(c) => setVideoIsQuizPresent(Boolean(c))}
                      />
                      <Label htmlFor="v-quiz" className="text-xs font-semibold text-slate-700 cursor-pointer">
                        Is Quiz Present
                      </Label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="v-status" className="text-xs font-bold text-slate-800 sm:text-right">Status</Label>
                    <div className="sm:col-span-3">
                      <select
                        id="v-status"
                        value={videoStatus}
                        onChange={(e) => setVideoStatus(e.target.value as "ACTIVE" | "INACTIVE")}
                        className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="INACTIVE">INACTIVE</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-2 pt-4">
                    <Button
                      type="submit"
                      disabled={isSavingVideo}
                      className="bg-blue-600 hover:bg-blue-700 text-white min-w-20 h-8 text-xs font-semibold uppercase"
                    >
                      {isSavingVideo && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                      {editingVideoId ? "UPDATE VIDEO" : "SAVE VIDEO"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={resetVideoForm}
                      className="min-w-20 h-8 text-xs font-medium uppercase border-slate-300"
                    >
                      CANCEL
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ========================================================== */}
      {/* VIEW 4: QUESTIONNAIRE VIEW (Matches Screenshot 5)          */}
      {/* ========================================================== */}
      {viewMode === "questionnaire_view" && canViewQuestions && (
        <div className="space-y-4">
          <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {/* Top Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50/70 px-2 pt-2 gap-1 text-sm font-medium">
              <button
                type="button"
                onClick={() => {
                  resetVideoForm();
                  setViewMode("details");
                  setActiveDetailsTab("languages");
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs font-medium border-t-2 border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              >
                <List className="h-4 w-4" />
                Course Details
              </button>
              <button
                type="button"
                onClick={() => setQuestionnaireSubTab("standard")}
                className={cn(
                  "flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs transition-colors",
                  questionnaireSubTab === "standard"
                    ? "font-semibold border-t-2 border-blue-600 bg-white text-blue-600 shadow-xs"
                    : "font-medium border-t-2 border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                )}
              >
                <Plus className="h-4 w-4" />
                Course Assessment
              </button>
              <button
                type="button"
                onClick={() => setQuestionnaireSubTab("interactive")}
                className={cn(
                  "flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs transition-colors",
                  questionnaireSubTab === "interactive"
                    ? "font-semibold border-t-2 border-blue-600 bg-white text-blue-600 shadow-xs"
                    : "font-medium border-t-2 border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                )}
              >
                <Plus className="h-4 w-4" />
                Video Quiz
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Questionnaire Language Dropdown Pill */}
              <div className="flex items-center justify-between flex-wrap gap-3">
                <LanguageSelect
                  value={selectedLangCode}
                  showCodeOnly
                  onChange={(newId, newName, newCode) => {
                    resetQuestionForm();
                    setSelectedLangId(String(newId));
                    setSelectedLangName(newName);
                    const matched = allBackendLanguages.find(
                      (l) => String(l.languageId) === String(newId) || l.language?.toLowerCase() === newName.toLowerCase()
                    );
                    const code = (newCode || matched?.languageCode || "en").toLowerCase();
                    setSelectedLangCode(code);
                  }}
                />
                <span className="text-xs text-slate-500">
                  Language Code: <strong className="font-mono text-slate-700 uppercase">{selectedLangCode}</strong>
                </span>
              </div>

              <h2 className="text-lg font-bold text-slate-900">
                Assessment Questions in {selectedLangName}
              </h2>

              {/* TAB CONTENT: Standard Questionnaire */}
              {questionnaireSubTab === "standard" && (
                <div className="border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b text-slate-800 font-bold">
                      <tr>
                        <th className="py-2.5 px-3 w-16">S.No.</th>
                        <th className="py-2.5 px-3 min-w-72">Question</th>
                        <th className="py-2.5 px-3 min-w-28 text-center">Correct Answer</th>
                        <th className="py-2.5 px-3 text-center w-20">Points</th>
                        <th className="py-2.5 px-3 text-center w-24">Status</th>
                        {canUpdateQuiz && <th className="py-2.5 px-3 text-center w-16">Edit</th>}
                        {/* {canDeleteQuiz && <th className="py-2.5 px-3 text-center w-16">Delete</th>} */}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loadingQuizzes ? (
                        <tr>
                          <td colSpan={canUpdateQuiz && canDeleteQuiz ? 7 : canUpdateQuiz || canDeleteQuiz ? 6 : 5} className="p-8 text-center text-slate-400">
                            <Loader2 className="h-5 w-5 animate-spin mx-auto text-blue-600 mb-2" />
                            Loading quizzes in {selectedLangName}…
                          </td>
                        </tr>
                      ) : quizzesList.length === 0 ? (
                        <tr>
                          <td colSpan={canUpdateQuiz && canDeleteQuiz ? 7 : canUpdateQuiz || canDeleteQuiz ? 6 : 5} className="p-8 text-center text-slate-400">
                            No quiz questions found for {selectedLangName}. You can add one below.
                          </td>
                        </tr>
                      ) : (
                        quizzesList.map((q, idx) => {
                          const options = [
                            { key: "answer1", val: q.answer1 },
                            { key: "answer2", val: q.answer2 },
                            { key: "answer3", val: q.answer3 },
                            { key: "answer4", val: q.answer4 },
                          ];
                          const isCorrect = (key: string) =>
                            q.correctAnswer?.toLowerCase() === key.toLowerCase();

                          return (
                            <tr key={q.quizId || q.id || idx} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-2.5 px-3 text-slate-500 font-mono">{idx + 1}</td>
                              <td className="py-2.5 px-3 text-slate-800">
                                <p className="font-semibold text-slate-900">{q.question}</p>
                                <div className="pl-2 pt-1.5 space-y-1 text-slate-600 text-[11px]">
                                  {options.map((opt, oIdx) => (
                                    <p
                                      key={oIdx}
                                      className={cn(
                                        "flex items-center gap-1.5",
                                        isCorrect(opt.key) && "font-semibold text-emerald-700"
                                      )}
                                    >
                                      <span>
                                        {oIdx + 1}. {opt.val}
                                      </span>
                                      {isCorrect(opt.key) && (
                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                      )}
                                    </p>
                                  ))}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-medium text-emerald-700 uppercase">
                                {q.correctAnswer}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono text-slate-700">
                                {q.points ?? 10}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <button
                                  type="button"
                                  disabled={togglingQuizId === (q.quizId ?? q.id)}
                                  onClick={() => handleToggleQuizStatus(q.quizId ?? q.id, q.status)}
                                  title={`Click to toggle status (${q.status?.toUpperCase() === "ACTIVE" ? "Inactivate" : "Activate"})`}
                                  className={cn(
                                    "inline-block rounded px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider cursor-pointer transition-opacity hover:opacity-80 disabled:opacity-50",
                                    q.status?.toUpperCase() === "ACTIVE"
                                      ? "bg-emerald-600"
                                      : "bg-slate-500"
                                  )}
                                >
                                  {togglingQuizId === (q.quizId ?? q.id) ? "..." : q.status || "ACTIVE"}
                                </button>
                              </td>
                              {canUpdateQuiz && (
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const qId = q.quizId ?? q.id;
                                      if (!qId) return;
                                      setEditingQuizId(qId);
                                      setQuestionText(q.question || "");
                                      setOpt1(q.answer1 || "");
                                      setOpt2(q.answer2 || "");
                                      setOpt3(q.answer3 || "");
                                      setOpt4(q.answer4 || "");
                                      const cAns = String(q.correctAnswer || "").toLowerCase();
                                      if (cAns === "answer1" || cAns === String(q.answer1 || "").toLowerCase()) {
                                        setRightAnswer(1);
                                      } else if (cAns === "answer2" || cAns === String(q.answer2 || "").toLowerCase()) {
                                        setRightAnswer(2);
                                      } else if (cAns === "answer3" || cAns === String(q.answer3 || "").toLowerCase()) {
                                        setRightAnswer(3);
                                      } else if (cAns === "answer4" || cAns === String(q.answer4 || "").toLowerCase()) {
                                        setRightAnswer(4);
                                      } else {
                                        setRightAnswer(1);
                                      }
                                      setQuizNameInput(q.quizName || "");
                                      success(`Loaded question ${qId} for editing`);
                                    }}
                                    className="text-xs text-blue-600 hover:underline font-medium"
                                  >
                                    Edit
                                  </button>
                                </td>
                              )}
                              {/* {canDeleteQuiz && (
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const qId = q.quizId ?? q.id;
                                      if (qId) handleDeleteQuiz(qId);
                                    }}
                                    className="text-xs text-rose-600 hover:underline font-medium"
                                  >
                                    Delete
                                  </button>
                                </td>
                              )} */}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB CONTENT: Interactive Questionnaire */}
              {questionnaireSubTab === "interactive" && (
                <div className="border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b text-slate-800 font-bold">
                      <tr>
                        <th className="py-2.5 px-3 w-16">S.No.</th>
                        <th className="py-2.5 px-3 min-w-28">Video</th>
                        <th className="py-2.5 px-3 min-w-64">Question</th>
                        <th className="py-2.5 px-3 min-w-56">Options / Image</th>
                        <th className="py-2.5 px-3 min-w-24 text-center">Correct Answer</th>
                        <th className="py-2.5 px-3 text-center w-20">Points</th>
                        <th className="py-2.5 px-3 text-center w-24">Status</th>
                        {canUpdateQuiz && <th className="py-2.5 px-3 text-center w-16">Edit</th>}
                        {/* {canDeleteQuiz && <th className="py-2.5 px-3 text-center w-16">Delete</th>} */}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loadingInteractiveQuizzes ? (
                        <tr>
                          <td colSpan={canUpdateQuiz && canDeleteQuiz ? 9 : canUpdateQuiz || canDeleteQuiz ? 8 : 7} className="p-8 text-center text-slate-400">
                            <Loader2 className="h-5 w-5 animate-spin mx-auto text-blue-600 mb-2" />
                            Loading interactive questions in {selectedLangName}…
                          </td>
                        </tr>
                      ) : interactiveQuizzesList.length === 0 ? (
                        <tr>
                          <td colSpan={canUpdateQuiz && canDeleteQuiz ? 9 : canUpdateQuiz || canDeleteQuiz ? 8 : 7} className="p-8 text-center text-slate-400">
                            No interactive assessment questions added yet for {selectedLangName}.
                          </td>
                        </tr>
                      ) : (
                        interactiveQuizzesList.map((iq, idx) => {
                          const isCorrect = (key: string) =>
                            iq.correctAnswer?.toLowerCase() === key.toLowerCase();

                          const matchedVideo = videosList.find(
                            (v) => String(v.videoId) === String(iq.videoId) || String(v.id) === String(iq.videoId)
                          );

                          return (
                            <tr key={iq.quizId || iq.id || idx} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-2.5 px-3 text-slate-500 font-mono">{idx + 1}</td>
                              <td className="py-2.5 px-3">
                                {matchedVideo ? (
                                  <div className="space-y-0.5 max-w-xs">
                                    <p className="font-semibold text-slate-900 truncate">{matchedVideo.title}</p>
                                    <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1 py-0.5 rounded">
                                      ID: {matchedVideo.videoId}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="font-mono text-slate-600 text-xs">
                                    {iq.videoName || (iq.videoId ? `Video ${iq.videoId}` : "—")}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="space-y-1 max-w-md">
                                  <p className="font-medium text-slate-900 leading-snug">{iq.question}</p>
                                  {iq.questionImageUrl && (
                                    <div className="flex items-center gap-2 pt-1">
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={iq.questionImageUrl}
                                        alt="Question Media"
                                        className="h-10 w-16 object-cover rounded border border-slate-200"
                                      />
                                      <a
                                        href={iq.questionImageUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-[11px] text-blue-600 hover:underline inline-flex items-center gap-1"
                                      >
                                        <ExternalLink className="h-3 w-3" /> View Image
                                      </a>
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="space-y-1.5">
                                  {[
                                    { key: "answer1", val: iq.answer1, url: iq.answer1Url },
                                    { key: "answer2", val: iq.answer2, url: iq.answer2Url },
                                    { key: "answer3", val: iq.answer3, url: iq.answer3Url },
                                    { key: "answer4", val: iq.answer4, url: iq.answer4Url },
                                  ]
                                    .filter((opt) => opt.val || opt.url)
                                    .map((opt, oIdx) => (
                                      <div
                                        key={oIdx}
                                        className={cn(
                                          "flex items-center gap-2 text-[11px]",
                                          isCorrect(opt.key) ? "font-semibold text-emerald-700" : "text-slate-600"
                                        )}
                                      >
                                        <span>{oIdx + 1}.</span>
                                        {opt.url ? (
                                          <div className="flex items-center gap-1.5">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                              src={opt.url}
                                              alt={opt.val || `Option ${oIdx + 1}`}
                                              className="h-6 w-8 object-cover rounded border border-slate-200"
                                            />
                                            <span>{opt.val || `Image Option ${oIdx + 1}`}</span>
                                          </div>
                                        ) : (
                                          <span>{opt.val}</span>
                                        )}
                                        {isCorrect(opt.key) && (
                                          <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                        )}
                                      </div>
                                    ))}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono font-medium text-emerald-700 uppercase">
                                {iq.correctAnswer}
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono text-slate-700">
                                {iq.points ?? 10}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <button
                                  type="button"
                                  disabled={togglingQuizId === (iq.quizId ?? iq.id)}
                                  onClick={() => handleToggleQuizStatus(iq.quizId ?? iq.id, iq.status)}
                                  title={`Click to toggle status (${iq.status?.toUpperCase() === "ACTIVE" ? "Inactivate" : "Activate"})`}
                                  className={cn(
                                    "inline-block rounded px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider cursor-pointer transition-opacity hover:opacity-80 disabled:opacity-50",
                                    iq.status?.toUpperCase() === "ACTIVE" ? "bg-emerald-600" : "bg-slate-500"
                                  )}
                                >
                                  {togglingQuizId === (iq.quizId ?? iq.id) ? "..." : iq.status || "ACTIVE"}
                                </button>
                              </td>
                              {canUpdateQuiz && (
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const qId = iq.quizId ?? iq.id;
                                      if (!qId) return;
                                      setEditingInteractiveQuizId(qId);
                                      setInteractiveQuestionText(iq.question || "");
                                      setInteractiveAfterVideo(iq.videoId ? String(iq.videoId) : "");

                                      // Determine type
                                      if (iq.answer1Url || iq.answer2Url) {
                                        setInteractiveQType("Image");
                                        setImageOpt1Url(iq.answer1Url || "");
                                        setImageOpt2Url(iq.answer2Url || "");
                                        setImageOpt3Url(iq.answer3Url || "");
                                        setImageOpt4Url(iq.answer4Url || "");
                                      } else if (iq.questionImageUrl) {
                                        setInteractiveQType("Pattern");
                                        setPatternImageUrl(iq.questionImageUrl || "");
                                        setInteractiveOpt1(iq.answer1 || "");
                                        setInteractiveOpt2(iq.answer2 || "");
                                        setInteractiveOpt3(iq.answer3 || "");
                                        setInteractiveOpt4(iq.answer4 || "");
                                      } else if (String(iq.questionType || "").toLowerCase() === "text") {
                                        setInteractiveQType("Text");
                                        setInteractiveOpt1(iq.answer1 || "");
                                        setInteractiveOpt2(iq.answer2 || "");
                                        setInteractiveOpt3(iq.answer3 || "");
                                        setInteractiveOpt4(iq.answer4 || "");
                                      } else {
                                        setInteractiveQType("True or False");
                                      }

                                      const cAns = String(iq.correctAnswer || "").toLowerCase();
                                      if (cAns === "answer1") setInteractiveRightAnswer(1);
                                      else if (cAns === "answer2") setInteractiveRightAnswer(2);
                                      else if (cAns === "answer3") setInteractiveRightAnswer(3);
                                      else if (cAns === "answer4") setInteractiveRightAnswer(4);
                                      else setInteractiveRightAnswer(1);

                                      success(`Loaded interactive question for editing`);
                                    }}
                                    className="text-xs text-blue-600 hover:underline font-medium"
                                  >
                                    Edit
                                  </button>
                                </td>
                              )}
                              {/* {canDeleteQuiz && (
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const qId = iq.quizId ?? iq.id;
                                      if (qId) {
                                        handleDeleteQuiz(qId);
                                      }
                                    }}
                                    className="text-xs text-rose-600 hover:underline font-medium"
                                  >
                                    Delete
                                  </button>
                                </td>
                              )} */}
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </Card>

          {/* Add Question Card (Standard Questionnaire) */}
          {questionnaireSubTab === "standard" && canCreateQuiz && (
            <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <CardHeader className="border-b px-6 py-3 bg-white">
                <CardTitle className="text-base font-bold text-slate-900">
                  {editingQuizId
                    ? `Edit Question - ${selectedLangName}`
                    : `Add Question - ${selectedLangName}`}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleAddQuestion} className="mx-auto max-w-3xl space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
                    <Label htmlFor="q-text" className="text-xs font-bold text-slate-800 sm:text-right">
                      Question
                    </Label>
                    <div className="sm:col-span-4">
                      <Input
                        id="q-text"
                        value={questionText}
                        onChange={(e) => setQuestionText(e.target.value)}
                        placeholder="Question"
                        className="h-9 text-xs"
                        required
                      />
                    </div>
                  </div>

                  {[
                    { label: "Option 1", val: opt1, setVal: setOpt1, idx: 1 },
                    { label: "Option 2", val: opt2, setVal: setOpt2, idx: 2 },
                    { label: "Option 3", val: opt3, setVal: setOpt3, idx: 3 },
                    { label: "Option 4", val: opt4, setVal: setOpt4, idx: 4 },
                  ].map((opt) => (
                    <div key={opt.idx} className="grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
                      <Label className="text-xs font-bold text-slate-800 sm:text-right">
                        {opt.label}
                      </Label>
                      <div className="sm:col-span-4 flex items-center gap-3">
                        <Input
                          value={opt.val}
                          onChange={(e) => opt.setVal(e.target.value)}
                          placeholder={opt.label}
                          className="h-9 text-xs flex-1"
                        />
                        <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer shrink-0">
                          <input
                            type="radio"
                            name="rightAnswer"
                            checked={rightAnswer === opt.idx}
                            onChange={() => setRightAnswer(opt.idx)}
                            className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500"
                          />
                          <span>(This is Right Answer)</span>
                        </label>
                      </div>
                    </div>
                  ))}

                  <div className="flex items-center justify-center gap-2 pt-4">
                    <Button
                      type="submit"
                      disabled={isSavingQuiz || loadingQuizzes}
                      className="bg-blue-600 hover:bg-blue-700 text-white min-w-20 h-8 text-xs font-semibold uppercase gap-1.5"
                    >
                      {isSavingQuiz && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {isSavingQuiz
                        ? (editingQuizId ? "UPDATING…" : "SAVING…")
                        : (editingQuizId ? "UPDATE" : "SAVE")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={resetQuestionForm}
                      className="min-w-20 h-8 text-xs font-medium uppercase border-slate-300"
                    >
                      CANCEL
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Add Question Card (Interactive Questionnaire - Matches attached screenshots) */}
          {questionnaireSubTab === "interactive" && canCreateQuiz && (
            <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <CardHeader className="border-b px-6 py-3 bg-white">
                <CardTitle className="text-base font-bold text-slate-900">
                  {editingInteractiveQuizId
                    ? `Edit Question - ${selectedLangName}`
                    : `Add Question - ${selectedLangName}`}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleSaveInteractiveQuestion} className="mx-auto max-w-3xl space-y-4">
                  {/* Question After Video */}
                  <div className="grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
                    <Label htmlFor="iq-after-video" className="text-xs font-bold text-slate-800 sm:text-right">
                      Question After Video
                    </Label>
                    <div className="sm:col-span-4">
                      <select
                        id="iq-after-video"
                        value={interactiveAfterVideo}
                        onChange={(e) => setInteractiveAfterVideo(e.target.value)}
                        className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      >
                        <option value="">Select Video...</option>
                        {videosList.map((vid) => (
                          <option key={vid.videoId || vid.id} value={String(vid.videoId || vid.id)}>
                            {vid.title} (ID: {vid.videoId || vid.id})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Question Type: Exactly 3 types */}
                  <div className="grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
                    <Label htmlFor="iq-type" className="text-xs font-bold text-slate-800 sm:text-right">
                      Question Type
                    </Label>
                    <div className="sm:col-span-4">
                      <select
                        id="iq-type"
                        value={interactiveQType}
                        onChange={(e) => {
                          const val = e.target.value as "True or False" | "Image" | "Pattern" | "Text";
                          setInteractiveQType(val);
                          setInteractiveRightAnswer(1);
                        }}
                        className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
                      >
                        <option value="True or False">True or False</option>
                        <option value="Image">Image</option>
                        <option value="Pattern">Pattern</option>
                        <option value="Text">Text</option>
                      </select>
                    </div>
                  </div>

                  {/* Question Text */}
                  <div className="grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
                    <Label htmlFor="iq-question" className="text-xs font-bold text-slate-800 sm:text-right">
                      Question
                    </Label>
                    <div className="sm:col-span-4">
                      <Input
                        id="iq-question"
                        value={interactiveQuestionText}
                        onChange={(e) => setInteractiveQuestionText(e.target.value)}
                        placeholder="Question"
                        className="h-9 text-xs"
                        required
                      />
                    </div>
                  </div>

                  {/* TYPE 4: Text */}
                  {interactiveQType === "Text" && (
                    <div className="space-y-3 pt-1">
                      {[
                        { label: "Option 1", val: interactiveOpt1, setVal: setInteractiveOpt1, idx: 1 },
                        { label: "Option 2", val: interactiveOpt2, setVal: setInteractiveOpt2, idx: 2 },
                        { label: "Option 3", val: interactiveOpt3, setVal: setInteractiveOpt3, idx: 3 },
                        { label: "Option 4", val: interactiveOpt4, setVal: setInteractiveOpt4, idx: 4 },
                      ].map((opt) => (
                        <div key={opt.idx} className="grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
                          <Label className="text-xs font-bold text-slate-800 sm:text-right">{opt.label}</Label>
                          <div className="sm:col-span-4 flex items-center gap-3">
                            <Input
                              value={opt.val}
                              onChange={(e) => opt.setVal(e.target.value)}
                              placeholder={`Enter ${opt.label}`}
                              className="h-9 text-xs flex-1"
                              required
                            />
                            <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer shrink-0 font-medium">
                              <input
                                type="radio"
                                name="iqRightAnswer"
                                checked={interactiveRightAnswer === opt.idx}
                                onChange={() => setInteractiveRightAnswer(opt.idx)}
                                className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500"
                              />
                              <span>(This is Right Answer)</span>
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* TYPE 1: True or False (Matches Screenshot 1) */}
                  {interactiveQType === "True or False" && (
                    <div className="space-y-3 pt-1">
                      <div className="grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
                        <Label className="text-xs font-bold text-slate-800 sm:text-right">Option 1</Label>
                        <div className="sm:col-span-4 flex items-center gap-3">
                          <Input value="TRUE" readOnly disabled className="h-9 text-xs flex-1 bg-slate-100 font-bold" />
                          <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer shrink-0 font-medium">
                            <input
                              type="radio"
                              name="iqRightAnswer"
                              checked={interactiveRightAnswer === 1}
                              onChange={() => setInteractiveRightAnswer(1)}
                              className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500"
                            />
                            <span>(This is Right Answer)</span>
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
                        <Label className="text-xs font-bold text-slate-800 sm:text-right">Option 2</Label>
                        <div className="sm:col-span-4 flex items-center gap-3">
                          <Input value="FALSE" readOnly disabled className="h-9 text-xs flex-1 bg-slate-100 font-bold" />
                          <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer shrink-0 font-medium">
                            <input
                              type="radio"
                              name="iqRightAnswer"
                              checked={interactiveRightAnswer === 2}
                              onChange={() => setInteractiveRightAnswer(2)}
                              className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500"
                            />
                            <span>(This is Right Answer)</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TYPE 2: Image (Matches Screenshot 2) */}
                  {interactiveQType === "Image" && (
                    <div className="space-y-3 pt-1">
                      <p className="text-[11px] text-slate-500 font-medium sm:pl-32">
                        Allowed formats: PNG, JPG, JPEG (Max 5 MB)
                      </p>
                      {[
                        { label: "Option 1", file: imageOpt1File, setFile: setImageOpt1File, url: imageOpt1Url, idx: 1 },
                        { label: "Option 2", file: imageOpt2File, setFile: setImageOpt2File, url: imageOpt2Url, idx: 2 },
                        { label: "Option 3", file: imageOpt3File, setFile: setImageOpt3File, url: imageOpt3Url, idx: 3 },
                        { label: "Option 4", file: imageOpt4File, setFile: setImageOpt4File, url: imageOpt4Url, idx: 4 },
                      ].map((opt) => (
                        <div key={opt.idx} className="grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
                          <Label className="text-xs font-bold text-slate-800 sm:text-right">{opt.label}</Label>
                          <div className="sm:col-span-4 flex items-center gap-3">
                            <div className="flex-1 flex items-center gap-2">
                              <Input
                                type="file"
                                accept=".jpg,.jpeg,.png"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] || null;
                                  if (f) {
                                    const c = validateImageFile(f);
                                    if (!c.valid) {
                                      toastError(c.error || "Only .png, .jpg, and .jpeg are allowed");
                                      e.target.value = "";
                                      return;
                                    }
                                  }
                                  opt.setFile(f);
                                }}
                                className="h-9 text-xs file:bg-slate-100 file:border-0 file:rounded file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                              />
                              {(opt.file || opt.url) && (
                                <div className="h-9 w-12 rounded border border-slate-200 overflow-hidden shrink-0">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={opt.file ? URL.createObjectURL(opt.file) : opt.url}
                                    alt={opt.label}
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                              )}
                            </div>
                            <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer shrink-0 font-medium">
                              <input
                                type="radio"
                                name="iqRightAnswer"
                                checked={interactiveRightAnswer === opt.idx}
                                onChange={() => setInteractiveRightAnswer(opt.idx)}
                                className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500"
                              />
                              <span>(This is Right Answer)</span>
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* TYPE 3: Pattern (Matches Screenshot 3) */}
                  {interactiveQType === "Pattern" && (
                    <div className="space-y-3 pt-1">
                      {/* Image/Pattern file upload */}
                      <div className="grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
                        <Label htmlFor="iq-pattern-img" className="text-xs font-bold text-slate-800 sm:text-right">
                          Image/Pattern
                        </Label>
                        <div className="sm:col-span-4 flex items-center gap-2">
                          <Input
                            id="iq-pattern-img"
                            type="file"
                            accept=".jpg,.jpeg,.png"
                            onChange={(e) => {
                              const f = e.target.files?.[0] || null;
                              if (f) {
                                const c = validateImageFile(f);
                                if (!c.valid) {
                                  toastError(c.error || "Only .png, .jpg, and .jpeg are allowed");
                                  e.target.value = "";
                                  return;
                                }
                              }
                              setPatternImageFile(f);
                            }}
                            className="h-9 text-xs file:bg-slate-100 file:border-0 file:rounded file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                          />
                          {(patternImageFile || patternImageUrl) && (
                            <div className="h-9 w-12 rounded border border-slate-200 overflow-hidden shrink-0">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={patternImageFile ? URL.createObjectURL(patternImageFile) : patternImageUrl}
                                alt="Pattern"
                                className="h-full w-full object-cover"
                              />
                            </div>
                          )}
                        </div>
                        <div className="sm:col-start-2 sm:col-span-4">
                          <p className="text-[11px] text-slate-500">Allowed formats: PNG, JPG, JPEG (Max 5 MB)</p>
                        </div>
                      </div>

                      {[
                        { label: "Option 1", val: interactiveOpt1, setVal: setInteractiveOpt1, idx: 1 },
                        { label: "Option 2", val: interactiveOpt2, setVal: setInteractiveOpt2, idx: 2 },
                        { label: "Option 3", val: interactiveOpt3, setVal: setInteractiveOpt3, idx: 3 },
                        { label: "Option 4", val: interactiveOpt4, setVal: setInteractiveOpt4, idx: 4 },
                      ].map((opt) => (
                        <div key={opt.idx} className="grid grid-cols-1 sm:grid-cols-5 items-center gap-3">
                          <Label className="text-xs font-bold text-slate-800 sm:text-right">{opt.label}</Label>
                          <div className="sm:col-span-4 flex items-center gap-3">
                            <Input
                              value={opt.val}
                              onChange={(e) => opt.setVal(e.target.value)}
                              placeholder={opt.label}
                              className="h-9 text-xs flex-1"
                              required
                            />
                            <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer shrink-0 font-medium">
                              <input
                                type="radio"
                                name="iqRightAnswer"
                                checked={interactiveRightAnswer === opt.idx}
                                onChange={() => setInteractiveRightAnswer(opt.idx)}
                                className="h-3.5 w-3.5 text-blue-600 focus:ring-blue-500"
                              />
                              <span>(This is Right Answer)</span>
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center justify-center gap-2 pt-4">
                    <Button
                      type="submit"
                      disabled={isSavingInteractiveQuiz || loadingInteractiveQuizzes}
                      className="bg-blue-600 hover:bg-blue-700 text-white min-w-20 h-8 text-xs font-semibold uppercase gap-1.5"
                    >
                      {isSavingInteractiveQuiz && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {isSavingInteractiveQuiz
                        ? (editingInteractiveQuizId ? "UPDATING…" : "SAVING…")
                        : (editingInteractiveQuizId ? "UPDATE" : "SAVE")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={resetInteractiveForm}
                      className="min-w-20 h-8 text-xs font-medium uppercase border-slate-300"
                    >
                      CANCEL
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      )}
        </div>
      </div>

      {/* Bulk Import Error Dialog */}
      <AlertDialog open={errorDialogOpen} onOpenChange={setErrorDialogOpen}>
        <AlertDialogContent size="xl" className="max-h-[85vh] flex flex-col p-6">
          <AlertDialogHeader className="space-y-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <AlertDialogTitle className="text-base font-semibold text-slate-900">
                  {importDialogTitle}
                </AlertDialogTitle>
                <AlertDialogDescription className="text-xs text-slate-500">
                  {importDialogDesc}
                </AlertDialogDescription>
              </div>
            </div>

            {/* Counts Summary Cards */}
            {importResult && (
              <div className="grid grid-cols-3 gap-3 pt-3 w-full">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-center">
                  <div className="text-[11px] font-medium text-slate-500 uppercase">Total Rows</div>
                  <div className="text-lg font-bold text-slate-800">{importResult.totalRows ?? 0}</div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 text-center">
                  <div className="text-[11px] font-medium text-emerald-700 uppercase">Success</div>
                  <div className="text-lg font-bold text-emerald-700">{importResult.successCount ?? 0}</div>
                </div>
                <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-2.5 text-center">
                  <div className="text-[11px] font-medium text-rose-700 uppercase">Failures</div>
                  <div className="text-lg font-bold text-rose-700">{importResult.failureCount ?? importResult.errors?.length ?? 0}</div>
                </div>
              </div>
            )}
          </AlertDialogHeader>

          {/* Errors Table */}
          <div className="flex-1 overflow-y-auto my-3 border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-700 font-semibold sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3 w-16">Row #</th>
                  <th className="py-2 px-3 w-28">Identifier</th>
                  <th className="py-2 px-3 w-28">Field</th>
                  <th className="py-2 px-3 w-32">Rejected Value</th>
                  <th className="py-2 px-3">Error Message</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {importResult?.errors && importResult.errors.length > 0 ? (
                  importResult.errors.map((err, idx) => (
                    <tr key={idx} className="hover:bg-rose-50/30 transition-colors">
                      <td className="py-2 px-3 font-mono font-medium text-slate-700">
                        {err.rowNumber || "—"}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600 truncate max-w-[120px]">
                        {err.identifier || "—"}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-800">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
                          {err.field || "—"}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-rose-700 truncate max-w-[140px]">
                        {err.rejectedValue !== undefined && err.rejectedValue !== null ? `"${err.rejectedValue}"` : "—"}
                      </td>
                      <td className="py-2 px-3 text-rose-600 font-medium">
                        {err.errorMessage}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      No errors to display
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <AlertDialogFooter className="border-t border-slate-100 pt-3">
            <AlertDialogCancel
              onClick={() => {
                setErrorDialogOpen(false);
                setImportResult(null);
              }}
              className="text-xs"
            >
              Close
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Course Confirmation Dialog */}
      <AlertDialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Course?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this course (ID: {course?.id})?
              <br />
              <strong className="text-slate-800 line-clamp-2 mt-2">{course?.courseName}</strong>
              <br />
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {isDeleting ? "Deleting…" : "Yes, Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Language Reference Dialog for Bulk Uploads */}
      <LanguageReferenceDialog
        open={langRefDialogOpen}
        onOpenChange={setLangRefDialogOpen}
      />
    </div>
  );
}
