"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, MapPin, Languages } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { getCityByIdAction, updateCityAction } from "@/features/cities/action";
import type { CityTranslationItem, SaveCityPayload } from "@/features/cities/types";
import { getAllLanguagesAction } from "@/features/languages/action";
import type { LanguageItem } from "@/features/languages/types";

type TranslationFields = {
  city: string;
  state: string;
  division: string;
  region: string;
};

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

  const [languages, setLanguages] = useState<LanguageItem[]>([]);
  const [translations, setTranslations] = useState<Record<number, TranslationFields>>({});

  useEffect(() => {
    if (!id) return;

    (async () => {
      setLoading(true);
      try {
        const [cityRes, langRes] = await Promise.all([
          getCityByIdAction(id),
          getAllLanguagesAction({ isActive: true }),
        ]);

        if (langRes.success && langRes.data) {
          setLanguages(langRes.data);
        }

        if (cityRes.success && cityRes.data) {
          const data = cityRes.data;
          setPinCode(data.pinCode || "");
          setCity(data.city || "");
          setState(data.state || "");
          setDivision(data.division || "");
          setRegion(data.region || "");

          if (Array.isArray(data.translations)) {
            const mapped: Record<number, TranslationFields> = {};
            for (const t of data.translations) {
              if (t.languageId) {
                mapped[t.languageId] = {
                  city: t.city || "",
                  state: t.state || "",
                  division: t.division || "",
                  region: t.region || "",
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
    () =>
      languages.filter((l) => l.languageId !== englishLanguage?.languageId),
    [languages, englishLanguage]
  );

  const updateTranslation = (
    languageId: number,
    field: keyof TranslationFields,
    value: string
  ) => {
    setTranslations((prev) => ({
      ...prev,
      [languageId]: {
        city: prev[languageId]?.city ?? "",
        state: prev[languageId]?.state ?? "",
        division: prev[languageId]?.division ?? "",
        region: prev[languageId]?.region ?? "",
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
        const entry = translations[lang.languageId];
        if (!entry) return null;
        const c = entry.city.trim();
        const s = entry.state.trim();
        const d = entry.division.trim();
        const r = entry.region.trim();
        if (!c && !s && !d && !r) return null;
        return {
          languageId: lang.languageId,
          ...(c ? { city: c } : {}),
          ...(s ? { state: s } : {}),
          ...(d ? { division: d } : {}),
          ...(r ? { region: r } : {}),
        };
      })
      .filter((item): item is CityTranslationItem => item !== null);

    const payload: SaveCityPayload = {
      pinCode: cleanPinCode,
      city: city.trim(),
      state: state.trim(),
      division: division.trim() || undefined,
      region: region.trim() || undefined,
      languageId: englishLanguage?.languageId ?? 13,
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
        action={
          <Button variant="outline" size="sm" asChild>
            <Link href="/cities">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Back to Cities
            </Link>
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="border-slate-200 shadow-xs">
          <CardHeader>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-blue-600" />
              <CardTitle className="text-base">Primary City &amp; Pincode Details</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Update city name, pincode, state, division, and region.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="pinCode" className="text-xs font-semibold text-slate-700">
                  Pincode <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="pinCode"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="e.g. 400001"
                  className="font-mono text-xs"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="city" className="text-xs font-semibold text-slate-700">
                  City Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Mumbai"
                  className="text-xs"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="state" className="text-xs font-semibold text-slate-700">
                  State Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="e.g. Maharashtra"
                  className="text-xs"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="division" className="text-xs font-semibold text-slate-700">
                  Division
                </Label>
                <Input
                  id="division"
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                  placeholder="e.g. Mumbai"
                  className="text-xs"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="region" className="text-xs font-semibold text-slate-700">
                  Region
                </Label>
                <Input
                  id="region"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="e.g. West"
                  className="text-xs"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-xs">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Languages className="h-4 w-4 text-blue-600" />
              <CardTitle className="text-base">Regional Translations (Optional)</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Update localized city, state, division, and region names for regional languages.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {otherLanguages.length === 0 ? (
              <p className="text-xs text-slate-500">No additional active languages configured.</p>
            ) : (
              otherLanguages.map((lang) => {
                const entry = translations[lang.languageId] ?? {
                  city: "",
                  state: "",
                  division: "",
                  region: "",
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
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
                      <div className="space-y-1">
                        <Label className="text-[11px] font-medium text-slate-600">Division</Label>
                        <Input
                          value={entry.division}
                          onChange={(e) =>
                            updateTranslation(lang.languageId, "division", e.target.value)
                          }
                          placeholder={`Division in ${lang.language}`}
                          className="h-8 text-xs bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-medium text-slate-600">Region</Label>
                        <Input
                          value={entry.region}
                          onChange={(e) =>
                            updateTranslation(lang.languageId, "region", e.target.value)
                          }
                          placeholder={`Region in ${lang.language}`}
                          className="h-8 text-xs bg-white"
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="outline" asChild disabled={isPending}>
            <Link href="/cities">Cancel</Link>
          </Button>
          <Button type="submit" disabled={isPending} className="bg-blue-600 hover:bg-blue-700 text-white">
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update City
          </Button>
        </div>
      </form>
    </div>
  );
}
