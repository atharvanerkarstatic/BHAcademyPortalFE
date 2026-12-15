"use client";

import { useEffect, useState, useTransition } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Edit,
  ExternalLink,
  FileSpreadsheet,
  Image as ImageIcon,
  List,
  Loader2,
  Upload,
  User,
  XCircle,
} from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth-context";
import {
  getAccountByIdAction,
  getAccountsAction,
  updateAccountAction,
  uploadMediaAction,
} from "@/features/accounts/action";
import type { AccountItem } from "@/features/accounts/types";
import { getAccountAssessmentResultsAction } from "@/features/assessments/action";
import type { AssessmentResultItem } from "@/features/assessments/types";
import { cn } from "@/lib/utils";
import { validateImageFile } from "@/lib/validations";

const ALLOWED_IMAGE_EXTS = ["jpg", "jpeg", "png"];

export default function AccountDetailPage() {
  const params = useParams();
  const router = useRouter();
  const idOrBhBp = params.id as string;

  const { can } = useAuth();
  const { success, error: toastError } = useToast();

  const [account, setAccount] = useState<AccountItem | null>(null);
  const [assessmentResults, setAssessmentResults] = useState<AssessmentResultItem[]>([]);
  const [fetching, setFetching] = useState(true);

  // View mode: "details" (matches screenshot 2) | "edit" (matches screenshot 3)
  const [isEditing, setIsEditing] = useState(false);

  // Edit form state
  const [name, setName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [bhBp, setBhBp] = useState("");
  const [emailId, setEmailId] = useState("");
  const [pincode, setPincode] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [active, setActive] = useState(true);

  const [isSaving, startSavingTransition] = useTransition();

  const canUpdate = can("users.update") || can("accounts.update");

  useEffect(() => {
    let mounted = true;
    setFetching(true);
    setIsEditing(false);
    setImageFile(null);

    Promise.all([
      getAccountByIdAction(idOrBhBp),
      getAccountAssessmentResultsAction(idOrBhBp, { page: 0, size: 12 }),
    ])
      .then(([res, resultsRes]) => {
        if (!mounted) return;
        if (res.success && res.data) {
          setAccount(res.data);
          populateForm(res.data);
        } else {
          toastError(res.error || "Failed to load account details");
        }
        if (resultsRes.success && resultsRes.data?.content) {
          setAssessmentResults(resultsRes.data.content);
        } else {
          setAssessmentResults([]);
        }
      })
      .catch((err) => {
        console.error("Failed to load account:", err);
        toastError("Failed to load account details");
      })
      .finally(() => {
        if (mounted) setFetching(false);
      });

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idOrBhBp]);

  const populateForm = (acc: AccountItem) => {
    setName(acc.name || "");
    const rawMobile = (acc.mobileNumber || acc.mobile || "").replace(/\D/g, "").slice(0, 10);
    setMobileNumber(rawMobile);
    setBhBp(acc.bhBp || acc.id || "");
    setEmailId(acc.emailId || acc.email || "");
    setPincode(acc.pinCode || acc.pincode || "");
    setActive(acc.active !== false && acc.status?.toLowerCase() !== "inactive");
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setImageFile(null);
      return;
    }
    const check = validateImageFile(file);
    if (!check.valid) {
      toastError(check.error || "Invalid image file");
      e.target.value = "";
      setImageFile(null);
      return;
    }
    setImageFile(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toastError("Full Name is required");
      return;
    }

    startSavingTransition(async () => {
      let imageString = account?.profilePic || account?.profileImage || account?.image || account?.profilePicture || "";
      if (imageFile) {
        try {
          const uploadFormData = new FormData();
          uploadFormData.append("file", imageFile);
          uploadFormData.append("path", `profile_image_${Date.now()}`);

          const uploadRes = await uploadMediaAction(uploadFormData);
          if (uploadRes.success && uploadRes.data) {
            imageString = uploadRes.data;
          } else {
            console.warn("Image upload warning:", uploadRes.error);
          }
        } catch (err) {
          console.error("Failed to upload image:", err);
        }
      }

      const finalBhBp = bhBp.trim() || account?.bhBp || idOrBhBp;
      const cleanedMobile = mobileNumber.replace(/\D/g, "");

      if (cleanedMobile && cleanedMobile.length !== 10) {
        toastError("Mobile number must be exactly 10 digits.");
        return;
      }

      // Payload matching:
      // {
      //   "name": "Rahul Sharma",
      //   "mobileNumber": null,
      //   "bhBp": "12345678",
      //   "emailId": "rahul.sharma@example.com",
      //   "image": "https://example.com/profile.jpg",
      //   "active": true,
      //   "pincode": "411002"
      // }
      const payload: Record<string, unknown> = {
        name: name.trim(),
        mobileNumber: cleanedMobile ? cleanedMobile : null,
        bhBp: finalBhBp,
        emailId: emailId.trim() || null,
        image: imageString || null,
        active: Boolean(active),
        pincode: pincode.trim() || null,
      };

      const res = await updateAccountAction(finalBhBp, payload);

      if (res.success) {
        success(res.message || "Account updated successfully");

        // Immediately fetch the fresh account details by account ID/bhBp and update the card
        try {
          const freshRes = await getAccountByIdAction(finalBhBp);
          if (freshRes.success && freshRes.data) {
            setAccount(freshRes.data);
            populateForm(freshRes.data);
          } else if (res.data) {
            setAccount(res.data);
            populateForm(res.data);
          }
        } catch {
          if (res.data) {
            setAccount(res.data);
            populateForm(res.data);
          }
        }

        setImageFile(null);
        setIsEditing(false);
      } else {
        toastError(res.error || "Failed to update account");
      }
    });
  };

  if (fetching) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        <p className="text-sm text-slate-500">Loading account details…</p>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" asChild className="gap-1.5 text-slate-600">
          <Link href="/accounts">
            <ArrowLeft className="h-4 w-4" />
            Back to Accounts
          </Link>
        </Button>
        <Card className="p-8 text-center text-slate-500">Account not found.</Card>
      </div>
    );
  }

  const isAccountActive = account.active !== false && account.status?.toLowerCase() !== "inactive";

  return (
    <div className="w-full space-y-4 pb-12">
      {/* Back button to Accounts page */}
      <div>
        <Button variant="ghost" size="sm" asChild className="gap-1.5 text-slate-600 hover:text-slate-900">
          <Link href="/accounts">
            <ArrowLeft className="h-4 w-4" />
            Back to Accounts
          </Link>
        </Button>
      </div>

      {/* Top Header & Breadcrumbs */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Account Details
        </h1>

        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-1.5 text-xs text-slate-500">
            <li>
              <Link href="/dashboard" className="text-blue-600 hover:underline">
                Dashboard
              </Link>
            </li>
            <li>/</li>
            <li>
              <Link href="/accounts" className="text-blue-600 hover:underline">
                Accounts
              </Link>
            </li>
            <li>/</li>
            <li className="text-slate-700 font-medium">Details</li>
          </ol>
        </nav>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* ========================================================== */}
        {/* Left Column: Account Details Side Card (Constant)          */}
        {/* ========================================================== */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-4">
          <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <CardHeader className="border-b px-4 py-3 bg-white">
              <CardTitle className="text-base font-semibold text-slate-900">Account Details</CardTitle>
            </CardHeader>

            <CardContent className="p-4 space-y-4">
              {/* Profile Image Preview Box (Matches Course Image Preview) */}
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
                {(() => {
                  const avatarSrc = (account.profilePic || account.profileImage || account.image || account.profilePicture) || undefined;
                  return avatarSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={avatarSrc}
                      src={avatarSrc}
                      alt={account.name}
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-1 text-slate-400">
                      <User className="h-10 w-10 text-slate-400" />
                      <span className="text-[10px] font-medium text-slate-400">No Profile Image</span>
                    </div>
                  );
                })()}
              </div>

              {/* Title below image */}
              <div className="text-center font-semibold text-slate-800 text-sm border-b pb-3">
                {account.name}
              </div>

              {/* Account Meta Info */}
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">Mobile:</span>
                  <span className="col-span-2 font-mono text-slate-600 truncate">
                    {account.mobileNumber || account.mobile || "—"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">BP Number:</span>
                  <span className="col-span-2 font-mono text-slate-700">
                    {account.bhBp || "—"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">Pincode:</span>
                  <span className="col-span-2 font-mono text-slate-600 truncate">
                    {account.pinCode || account.pincode || "—"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">State:</span>
                  <span className="col-span-2 text-slate-600 truncate">{account.state || "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">City:</span>
                  <span className="col-span-2 text-slate-600 truncate">{account.city || "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">District:</span>
                  <span className="col-span-2 text-slate-600 truncate">{account.district || "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">Language:</span>
                  <span className="col-span-2 text-slate-600 truncate">{account.languageName || "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">MS BP:</span>
                  <span className="col-span-2 font-mono text-slate-600 truncate">{account.msBp || "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">MS Profile:</span>
                  <span className="col-span-2 text-slate-600 truncate">{account.msProfile || "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">KYC Status:</span>
                  <span className="col-span-2 text-slate-600 truncate">{account.kycStatus || "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">Profession:</span>
                  <span className="col-span-2 text-slate-600 truncate">{account.profession || "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">YOE:</span>
                  <span className="col-span-2 text-slate-600 truncate">{account.yoe ?? "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <span className="font-semibold text-slate-700">DOB:</span>
                  <span className="col-span-2 text-slate-600 truncate">{account.dateOfBirth || "—"}</span>
                </div>
              </div>

              {/* Action Buttons on Left Sidebar (Matches Screenshot 2 & 3) */}
              <div className="space-y-2 pt-2 border-t">
                {/* Active / Inactive Badge Button */}
                <Button
                  type="button"
                  className={cn(
                    "w-full justify-center gap-1.5 text-xs font-semibold text-white h-8 cursor-default",
                    isAccountActive ? "bg-emerald-600 hover:bg-emerald-600" : "bg-rose-600 hover:bg-rose-600"
                  )}
                >
                  {isAccountActive ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  {isAccountActive ? "Active" : "Inactive"}
                </Button>

                {/* Edit Account or Back to Details button */}
                {isEditing ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      populateForm(account);
                      setIsEditing(false);
                    }}
                    className="w-full justify-center gap-1.5 text-xs font-medium text-blue-600 border-blue-400 hover:bg-blue-50 h-8"
                  >
                    <Edit className="h-3.5 w-3.5" />
                    Back to Details
                  </Button>
                ) : (
                  canUpdate && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        populateForm(account);
                        setIsEditing(true);
                      }}
                      className="w-full justify-center gap-1.5 text-xs font-medium text-blue-600 border-blue-400 hover:bg-blue-50 h-8"
                    >
                      <Edit className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                  )
                )}

                {/* Download Button */}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const exportId = account.id || account.bhBp || "";
                    const exportStatus = isAccountActive ? "Active" : "Inactive";
                    const csvContent = `ID,Name,Mobile,BP Number,State,District,City,Status\n"${exportId}","${account.name || ""}","${account.mobile || ""}","${account.bhBp || ""}","${account.state || ""}","${account.district || ""}","${account.city || ""}","${exportStatus}"\n`;
                    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `account_${exportId || "details"}_details.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                    success("Account details downloaded");
                  }}
                  className="w-full justify-center gap-1.5 text-xs font-medium text-blue-600 border-blue-300 hover:bg-blue-50 h-8"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ========================================================== */}
        {/* Right Column: Assessment Results OR Edit Form              */}
        {/* ========================================================== */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          {/* VIEW A: Assessment Results (Matches Screenshot 2) */}
          {!isEditing && (
            <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <CardHeader className="border-b px-6 py-3 bg-white">
                <CardTitle className="text-base font-bold text-slate-900">
                  Assessment Results
                </CardTitle>
              </CardHeader>

              <CardContent className="p-6 space-y-4">
                {assessmentResults.length > 0 ? (
                  assessmentResults.map((result, idx) => {
                    const raw =
                      result.result === null || result.result === undefined
                        ? ""
                        : String(result.result).trim().toUpperCase();
                    const isPass =
                      raw === "TRUE" ||
                      raw === "PASS" ||
                      raw === "PASSED" ||
                      raw === "ACTIVE" ||
                      raw === "SUCCESS" ||
                      raw === "COMPLETED";
                    const isFail =
                      raw === "FALSE" ||
                      raw === "FAIL" ||
                      raw === "FAILED" ||
                      raw === "INACTIVE";
                    const displayStatus = !raw
                      ? "-"
                      : isPass
                        ? "PASS"
                        : isFail
                          ? "FAIL"
                          : String(result.result).toUpperCase();

                    const correct = result.correctAnswerCount ?? 0;
                    const total = result.totalQuestionCount ?? 0;
                    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
                    const dateStr = result.completionDate || result.date || "—";
                    const timeStr = result.completionTime ? ` ${result.completionTime}` : "";

                    return (
                      <div
                        key={result.id ?? idx}
                        className={cn(
                          "rounded-lg border-l-4 border border-slate-200 bg-white p-4 shadow-2xs grid grid-cols-1 md:grid-cols-12 md:items-center gap-4 text-xs transition-colors hover:bg-slate-50/60",
                          isPass
                            ? "border-l-emerald-600"
                            : isFail
                              ? "border-l-rose-500"
                              : "border-l-slate-400"
                        )}
                      >
                        <div className="md:col-span-5 space-y-1 min-w-0">
                          <p className="font-bold text-slate-800 text-sm truncate">{result.course}</p>
                          <p className="text-slate-500 font-medium">{result.language || "—"}</p>
                        </div>

                        <div className="md:col-span-3 space-y-1.5 md:text-center">
                          <p className="font-semibold text-slate-800">
                            {correct} / {total} ({pct}%)
                          </p>
                          <div className="flex items-center md:justify-center gap-2">
                            <span
                              className={cn(
                                "inline-block rounded px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider",
                                isPass
                                  ? "bg-emerald-600"
                                  : isFail
                                    ? "bg-rose-600"
                                    : "bg-slate-500"
                              )}
                            >
                              {displayStatus}
                            </span>
                            {(result.retakeCount ?? 0) > 0 && (
                              <span className="text-[11px] text-slate-500">
                                Retakes: {result.retakeCount}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="md:col-span-4 space-y-1 text-slate-500 md:text-right">
                          <p>
                            Date: <span className="font-mono text-slate-700">{dateStr}{timeStr}</span>
                          </p>
                          <p>
                            Training: <span className="text-slate-700">{result.modeOfTraining || "—"}</span>
                            {result.trainer ? ` (${result.trainer})` : ""}
                          </p>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 text-center text-slate-400 text-xs">
                    No assessment results found for this account.
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* VIEW B: Edit Account Form (Matches Screenshot 3) */}
          {isEditing && (
            <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <CardHeader className="border-b px-6 py-3 bg-white">
                <CardTitle className="text-base font-bold text-slate-900">Edit Account</CardTitle>
              </CardHeader>

              <CardContent className="p-6">
                <form onSubmit={handleSave} className="mx-auto max-w-2xl space-y-4">
                  {/* Full Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="edit-name" className="text-xs font-semibold text-slate-700 sm:text-right">
                      Full Name
                    </Label>
                    <div className="sm:col-span-3">
                      <Input
                        id="edit-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Full Name"
                        className="h-9 text-xs"
                        required
                      />
                    </div>
                  </div>

                  {/* Mobile Number (Read-only) */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="edit-mobile" className="text-xs font-semibold text-slate-700 sm:text-right">
                      Mobile Number
                    </Label>
                    <div className="sm:col-span-3">
                      <Input
                        id="edit-mobile"
                        value={mobileNumber}
                        readOnly
                        disabled
                        placeholder="10-digit mobile number"
                        className="h-9 text-xs font-mono bg-slate-100 text-slate-500 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {/* BP Number (Read-only) */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="edit-bp" className="text-xs font-semibold text-slate-700 sm:text-right">
                      BP Number
                    </Label>
                    <div className="sm:col-span-3">
                      <Input
                        id="edit-bp"
                        value={bhBp}
                        readOnly
                        disabled
                        placeholder="e.g. 12345678"
                        className="h-9 text-xs font-mono bg-slate-100 text-slate-500 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  {/* Pincode */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="edit-pincode" className="text-xs font-semibold text-slate-700 sm:text-right">
                      Pincode
                    </Label>
                    <div className="sm:col-span-3">
                      <Input
                        id="edit-pincode"
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                        placeholder="e.g. 411002"
                        className="h-9 text-xs font-mono"
                      />
                    </div>
                  </div>

                  {/* Active Status */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="edit-active" className="text-xs font-semibold text-slate-700 sm:text-right">
                      Status
                    </Label>
                    <div className="sm:col-span-3 flex items-center gap-2">
                      <Checkbox
                        id="edit-active"
                        checked={active}
                        onCheckedChange={(checked) => setActive(Boolean(checked))}
                      />
                      <Label htmlFor="edit-active" className="text-xs font-medium text-slate-700 cursor-pointer">
                        Account is Active
                      </Label>
                    </div>
                  </div>

                  {/* Profile Picture */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
                    <Label htmlFor="edit-pic" className="text-xs font-semibold text-slate-700 sm:text-right">
                      Profile Picture
                    </Label>
                    <div className="sm:col-span-3">
                      <Input
                        id="edit-pic"
                        type="file"
                        accept=".jpg,.jpeg,.png"
                        onChange={handleImageChange}
                        className="h-9 text-xs file:bg-slate-100 file:border-0 file:rounded file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
                      />
                      <p className="mt-1 text-[11px] text-slate-500">Allowed formats: PNG, JPG, JPEG (Max 5 MB)</p>
                    </div>
                  </div>

                  {/* SAVE / CANCEL buttons */}
                  <div className="flex items-center justify-center gap-2 pt-4">
                    <Button
                      type="submit"
                      disabled={isSaving}
                      className="bg-blue-600 hover:bg-blue-700 text-white min-w-20 h-8 text-xs font-semibold uppercase"
                    >
                      {isSaving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                      SAVE
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        populateForm(account);
                        setIsEditing(false);
                      }}
                      className="min-w-20 h-8 text-xs font-medium uppercase border-slate-300"
                    >
                      BACK
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
