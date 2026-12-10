"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { getCityByIdAction, updateCityAction } from "@/features/cities/action";
import type { CityTranslationItem, SaveCityPayload } from "@/features/cities/types";
import { getAllLanguagesAction } from "@/features/languages/action";
import type { LanguageItem } from "@/features/languages/types";
import {
  getRegionsByDivisionAction,
  getReportFilterOptionsAction,
} from "@/features/reports/action";

type TranslationFields = {
  city: string;
  state: string;
};

const selectClassName =
  "h-9 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50";

export default function EditCityPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { success, error: toastError } = useToast();
  const [isPending, startTransition] = useTransition();
  const [loading, setLoading] = useState(true);

  const [pinCode, setPinCode] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [division, setDivision] = useState("");
  const [region, setRegion] = useState("");

  const [divisions, setDivisions] = useState<string[]>([]);
  const [regions, setRegions] = useState<string[]>([]);
  const [loadingRegions, setLoadingRegions] = useState(false);

  const [languages, setLanguages] = useState<LanguageItem[]>([]);
  const [translations, setTranslations] = useState<Record<string, TranslationFields>>({});

  useEffect(() => {
    if (!id) return;

    (async () => {
      setLoading(true);
      try {
        const [cityRes, langRes, filterRes] = await Promise.all([
          getCityByIdAction(id),
          getAllLanguagesAction({ isActive: true }),
          getReportFilterOptionsAction({ fields: ["division", "region"] }),
        ]);

        if (langRes.success && langRes.data) {
          setLanguages(langRes.data);
        }
        if (filterRes.divisions) {
          setDivisions(filterRes.divisions);
        }

        if (cityRes.success && cityRes.data) {
          const data = cityRes.data;
          setPinCode(data.pinCode || "");
          setCity(data.city || "");
          setState(data.state || "");
          const initialDiv = data.division || "";
          setDivision(initialDiv);
          setRegion(data.region || "");

          if (initialDiv) {
            const regRes = await getRegionsByDivisionAction(initialDiv);
            if (regRes.success && regRes.data) {
              setRegions(regRes.data);
            }
          }

          if (Array.isArray(data.translations)) {
            const mapped: Record<string, TranslationFields> = {};
            for (const t of data.translations) {
              if (t.languageId) {
                mapped[String(t.languageId)] = {
                  city: t.city || "",
                  state: t.state || "",
                };
              }
            }
            setTranslations(mapped);
          }
        } else {
          toastError(cityRes.error || "Failed to load city details.");
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [id, toastError]);

  const handleDivisionChange = async (nextDivision: string) => {
    setDivision(nextDivision);
    setRegion("");
    if (!nextDivision) {
      setRegions([]);
      return;
    }
    setLoadingRegions(true);
    try {
      const res = await getRegionsByDivisionAction(nextDivision);
      if (res.success && res.data) {
        setRegions(res.data);
      } else {
        setRegions([]);
      }
    } finally {
      setLoadingRegions(false);
    }
  };

  const englishLanguage = useMemo(
    () =>
      languages.find(
        (l) =>
          l.languageCode?.toLowerCase() === "en" ||
          l.language?.toLowerCase().includes("english")
      ),
    [languages]
  );

  const otherLanguages = useMemo(
    () => languages.filter((l) => l.languageId !== englishLanguage?.languageId),
    [languages, englishLanguage]
  );

  const updateTranslation = (
    languageId: string | number,
    field: keyof TranslationFields,
    value: string
  ) => {
    const key = String(languageId);
    setTranslations((prev) => ({
      ...prev,
      [key]: {
        city: prev[key]?.city ?? "",
        state: prev[key]?.state ?? "",
        [field]: value,
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const cleanPinCode = pinCode.trim();
    if (!cleanPinCode) {
      toastError("Pincode is required.");
      return;
    }
    if (!/^\d{6}$/.test(cleanPinCode)) {
      toastError("Pincode must be a 6-digit number.");
      return;
    }
    if (!city.trim()) {
      toastError("City name is required.");
      return;
    }
    if (!state.trim()) {
      toastError("State name is required.");
      return;
    }

    const translationPayload: CityTranslationItem[] = otherLanguages
      .map((lang) => {
        const entry = translations[String(lang.languageId)];
        if (!entry) return null;
        const c = entry.city.trim();
        const s = entry.state.trim();
        if (!c && !s) return null;
        return {
          languageId: Number(lang.languageId),
          ...(c ? { city: c } : {}),
          ...(s ? { state: s } : {}),
        };
      })
      .filter((item): item is CityTranslationItem => item !== null);

    const payload: SaveCityPayload = {
      pinCode: cleanPinCode,
      city: city.trim(),
      state: state.trim(),
      division: division.trim() || undefined,
      region: region.trim() || undefined,
      languageId: Number(englishLanguage?.languageId ?? 13),
      translations: translationPayload,
    };

    startTransition(async () => {
      const res = await updateCityAction(id, payload);
      if (res.success) {
        success(res.message || "City updated successfully");
        router.push("/cities");
      } else {
        toastError(res.error || "Failed to update city.");
      }
    });
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Edit City"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Manage Cities", href: "/cities" },
          { label: "Edit City" },
        ]}
      />

      <Card className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <CardHeader className="border-b px-6 py-4 bg-white flex flex-row items-center justify-between">
          <CardTitle className="text-base font-bold text-slate-900">Edit City</CardTitle>
          <Button variant="outline" size="sm" asChild className="h-8 text-xs">
            <Link href="/cities">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Back
            </Link>
          </Button>
        </CardHeader>

        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-5">
            {/* Pincode */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="pinCode" className="text-xs font-semibold text-slate-700 sm:text-right">
                Pincode <span className="text-rose-500">*</span>
              </Label>
              <div className="sm:col-span-3">
                <Input
                  id="pinCode"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="e.g. 400001"
                  className="h-9 font-mono text-xs"
                  required
                />
              </div>
            </div>

            {/* City Name */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="city" className="text-xs font-semibold text-slate-700 sm:text-right">
                City Name <span className="text-rose-500">*</span>
              </Label>
              <div className="sm:col-span-3">
                <Input
                  id="city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Mumbai"
                  className="h-9 text-xs"
                  required
                />
              </div>
            </div>

            {/* State Name */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="state" className="text-xs font-semibold text-slate-700 sm:text-right">
                State Name <span className="text-rose-500">*</span>
              </Label>
              <div className="sm:col-span-3">
                <Input
                  id="state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="e.g. Maharashtra"
                  className="h-9 text-xs"
                  required
                />
              </div>
            </div>

            {/* Division */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="division" className="text-xs font-semibold text-slate-700 sm:text-right">
                Division
              </Label>
              <div className="sm:col-span-3">
                <select
                  id="division"
                  value={division}
                  onChange={(e) => handleDivisionChange(e.target.value)}
                  className={selectClassName}
                >
                  <option value="">Select Division</option>
                  {divisions.map((div) => (
                    <option key={div} value={div}>
                      {div}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Region */}
            <div className="grid grid-cols-1 sm:grid-cols-4 items-center gap-4">
              <Label htmlFor="region" className="text-xs font-semibold text-slate-700 sm:text-right">
                Region
              </Label>
              <div className="sm:col-span-3">
                <select
                  id="region"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  disabled={!division || loadingRegions}
                  className={selectClassName}
                >
                  <option value="">
                    {loadingRegions
                      ? "Loading regions..."
                      : !division
                        ? "Select Division first"
                        : "Select Region"}
                  </option>
                  {regions.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Regional Translations */}
            <div className="pt-4 border-t border-slate-200 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Regional Translations (Optional)
              </h3>
              {otherLanguages.length === 0 ? (
                <p className="text-xs text-slate-500">No additional active languages configured.</p>
              ) : (
                otherLanguages.map((lang) => {
                  const entry = translations[String(lang.languageId)] ?? {
                    city: "",
                    state: "",
                  };
                  return (
                    <div
                      key={lang.languageId}
                      className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                    >
                      <p className="text-xs font-semibold text-slate-800">
                        {lang.language}
                        {lang.languageCode ? ` (${lang.languageCode})` : ""}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-[11px] font-medium text-slate-600">City</Label>
                          <Input
                            value={entry.city}
                            onChange={(e) =>
                              updateTranslation(lang.languageId, "city", e.target.value)
                            }
                            placeholder={`City in ${lang.language}`}
                            className="h-8 text-xs bg-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px] font-medium text-slate-600">State</Label>
                          <Input
                            value={entry.state}
                            onChange={(e) =>
                              updateTranslation(lang.languageId, "state", e.target.value)
                            }
                            placeholder={`State in ${lang.language}`}
                            className="h-8 text-xs bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
              <div className="hidden sm:block" />
              <div className="sm:col-span-3 flex items-center gap-3">
                <Button
                  type="submit"
                  disabled={isPending}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-5"
                >
                  {isPending && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                  Update City
                </Button>
                <Button type="button" variant="outline" asChild disabled={isPending} className="text-xs">
                  <Link href="/cities">Cancel</Link>
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
