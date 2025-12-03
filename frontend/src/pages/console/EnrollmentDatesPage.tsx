// TP: Gemini 3
import { useEffect, useState } from "react";
import { useForm, useFieldArray, UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";

// Custom Hooks
import { useAutoApiResource, useManualApiResource } from "@/hooks/api";
import { generateSemesterId, TERMS, Term } from "@shared/utils/semester.utils";
import { EnrollmentFormSchema, type EnrollmentFormValues } from "@app-types";

// UI Components
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Standing } from "@shared/academic";
// --- Types ---
import type { Semester } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";

const getDefaultEnrollmentDates = () => [
  {
    standing: Standing.Senior,
    priorityCreditThreshold: 100,
    highPriorityWindow: { startDate: "", endDate: "" },
    lowPriorityWindow: { startDate: "", endDate: "" },
  },
  {
    standing: Standing.Junior,
    priorityCreditThreshold: 57,
    highPriorityWindow: { startDate: "", endDate: "" },
    lowPriorityWindow: { startDate: "", endDate: "" },
  },
  {
    standing: Standing.Sophomore,
    priorityCreditThreshold: 24,
    highPriorityWindow: { startDate: "", endDate: "" },
    lowPriorityWindow: { startDate: "", endDate: "" },
  },
  {
    standing: Standing.Freshman,
    priorityCreditThreshold: 0,
    highPriorityWindow: { startDate: "", endDate: "" },
    lowPriorityWindow: { startDate: "", endDate: "" },
  },
];

// Helper: Converts Date object or ISO string to "YYYY-MM-DDTHH:mm" for HTML inputs
const toInputString = (dateVal: Date | string | undefined): string => {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  return d.toISOString().slice(0, 16);
};

const EnrollmentDatesPage = () => {
  const { user } = useAuth();
  const [isNewSemester, setIsNewSemester] = useState(false);

  // 1. Setup Form
  const form = useForm<EnrollmentFormValues>({
    resolver: zodResolver(EnrollmentFormSchema),
    defaultValues: {
      year: new Date().getFullYear() + 1,
      term: Term.Fall,
      semesterId: generateSemesterId(new Date().getFullYear() + 1, Term.Fall),
      enrollmentDates: getDefaultEnrollmentDates(),
    },
  });

  const { fields } = useFieldArray({
    control: form.control,
    name: "enrollmentDates",
  });

  // Watch inputs to calculate ID
  const watchYear = form.watch("year");
  const watchTerm = form.watch("term");
  const currentSemesterId = watchYear > 1900 && watchYear < 3000 ? generateSemesterId(watchYear, watchTerm) : null;
  console.log("Current Semester ID:", currentSemesterId);
  // --------------------------------------------------------------------------
  // HOOK 1: Auto-Fetch Semester Details
  // --------------------------------------------------------------------------
  // This automatically runs when currentSemesterId changes.
  // It has built-in debouncing via the hook options (default 300ms).
  const {
    data: apiResponse,
    loading: isLoadingDetails,
    error: fetchError,
    fetchNow: refetchDetails, // We can use this to force refresh after save
  } = useAutoApiResource<ApiResponse<Semester>>(currentSemesterId ? `/semesters/${currentSemesterId}` : null);

  // --------------------------------------------------------------------------
  // HOOK 2: Manual API for Saving
  // --------------------------------------------------------------------------
  const { loading: isSaving, fetchNow: executeSave } = useManualApiResource<ApiResponse<null>>();

  // --------------------------------------------------------------------------
  // Effect: Populate Form when Data Arrives
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!currentSemesterId) return;
    // Update the ID in the form state whenever inputs change
    form.setValue("semesterId", currentSemesterId);

    if (isLoadingDetails) return;

    if (apiResponse?.success && apiResponse.type === "simple") {
      // CASE: Semester Exists
      setIsNewSemester(false);
      const semesterData = apiResponse.data;
      // If we have enrollment dates, populate them. Otherwise (if DB is partial), merge with defaults.
      const enrollmentDates = semesterData.enrollmentDates;

      const defaultDates = getDefaultEnrollmentDates();

      const mergedDates = defaultDates.map((defaultDate) => {
        const existingDate = enrollmentDates.find((ed) => ed.standing === defaultDate.standing);

        if (existingDate) {
          return {
            ...existingDate,
            highPriorityWindow: {
              startDate: toInputString(existingDate.highPriorityWindow.startDate),
              endDate: toInputString(existingDate.highPriorityWindow.endDate),
            },
            lowPriorityWindow: {
              startDate: toInputString(existingDate.lowPriorityWindow.startDate),
              endDate: toInputString(existingDate.lowPriorityWindow.endDate),
            },
          };
        }

        return defaultDate;
      });

      form.setValue("enrollmentDates", mergedDates);
    } else {
      // CHANGED So that we can't create empty semester on not found
      toast.error("Semester not found. Please create the semester before setting enrollment dates by importing.");
      // // CASE: Semester Not Found (or Error) -> Assume Create Mode
      // // We assume a 404/null data means it doesn't exist yet.
      setIsNewSemester(true);
      // form.setValue("enrollmentDates", getDefaultEnrollmentDates());
    }
  }, [currentSemesterId, apiResponse, fetchError, isLoadingDetails, form]);

  // --------------------------------------------------------------------------
  // Submit Handler
  // --------------------------------------------------------------------------
  const onSubmit = async (values: EnrollmentFormValues) => {
    try {
      // We use the manual hook to fire the request
      const result = await executeSave(`/semesters/${values.semesterId}/enrollment-dates`, {
        method: "PUT", // PUT handles both Create and Update in our backend logic
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
        }),
      });

      // Modified api.ts to return result because otherwise we can't show toast based on success
      // This because the state of data snapshots the previous value and doesn't update immediately.
      if (result) {
        toast.success(isNewSemester ? "Semester created successfully" : "Dates updated successfully");
        // Optional: Refresh the data to ensure we are in sync with DB
        refetchDetails();
      } else {
        toast.error("Failed to save. Please try again.");
      }
    } catch (error) {
      // Your useManualApiResource catches errors internally and puts them in 'error' state,
      // but if the fetch throws, we catch it here too.
      toast.error("Failed to save. Please check your network connection.");
    }
  };

  if (!user || user.role !== "Registrar") return <div className="p-8">Access Denied</div>;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Enrollment Configuration</h1>
          <p className="text-muted-foreground">Configure registration windows by class standing.</p>
        </div>
      </div>

      <Separator />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          {/* --- TOP SECTION: SELECTOR --- */}
          <Card className="bg-slate-50 border-dashed">
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
                {/* Year Input */}
                <FormField
                  control={form.control}
                  name="year"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-bold">Academic Year</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} onChange={(e) => field.onChange(Number(e.target.value))} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                {/* Term Select */}
                <FormField
                  control={form.control}
                  name="term"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-bold">Term</FormLabel>
                      <Select
                        onValueChange={(val) => field.onChange(Number(val))}
                        value={field.value?.toString() ?? ""}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select Term" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {TERMS.map((t) => (
                            <SelectItem key={t.value} value={t.value.toString()}>
                              {t.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />

                {/* ID Preview & Status */}
                <div className="flex flex-col justify-end h-full pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-muted-foreground">ID: {currentSemesterId}</span>

                    {isLoadingDetails ? (
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    ) : isNewSemester ? (
                      <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded font-bold">
                        Doesn't Exist
                      </span>
                    ) : (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded font-bold">
                        EDITING EXISTING
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* --- RULES SECTION --- */}
          <div className="space-y-6">
            {fields.map((field, index) => (
              <StandingRuleCard key={field.id} index={index} form={form} />
            ))}
          </div>

          {/* --- FOOTER --- */}
          <div className="sticky bottom-6 flex justify-end bg-background/80 backdrop-blur p-4 border rounded-lg shadow-lg">
            <Button type="submit" size="lg" disabled={isSaving || isLoadingDetails}>
              {isSaving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <Save className="w-4 h-4 mr-2" />
              {isNewSemester ? "Create & Save" : "Save Changes"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
};

// --- Sub-Component: The Rule Card (Unchanged visual logic) ---
function StandingRuleCard({ index, form }: { index: number; form: UseFormReturn<EnrollmentFormValues> }) {
  const standingValue = form.getValues(`enrollmentDates.${index}.standing`);
  const labelMap: Record<string, string> = {
    U4: "Senior (U4)",
    U3: "Junior (U3)",
    U2: "Sophomore (U2)",
    U1: "Freshman (U1)",
  };

  return (
    <Card className="border-l-4 border-l-primary/50">
      <CardHeader className="pb-2">
        <div className="flex justify-between items-center">
          <CardTitle className="text-xl">{labelMap[standingValue]}</CardTitle>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Split Threshold:</span>
            <FormField
              control={form.control}
              name={`enrollmentDates.${index}.priorityCreditThreshold`}
              render={({ field }) => (
                <FormItem className="space-y-0">
                  <FormControl>
                    <Input {...field} type="number" className="w-20 h-8" />
                  </FormControl>
                </FormItem>
              )}
            />
            <span className="text-sm text-muted-foreground">credits</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid md:grid-cols-2 gap-6">
          {/* High Priority */}
          <div className="p-4 bg-green-50/50 dark:bg-green-950/20 rounded-lg border space-y-3">
            <div className="font-semibold text-green-700 dark:text-green-400 text-sm">High Priority Window</div>
            <div className="grid grid-cols-2 gap-2">
              <FormField
                control={form.control}
                name={`enrollmentDates.${index}.highPriorityWindow.startDate`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Start Date</FormLabel>
                    <FormControl>
                      <Input {...field} type="datetime-local" className="h-8 text-xs" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`enrollmentDates.${index}.highPriorityWindow.endDate`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">End Date</FormLabel>
                    <FormControl>
                      <Input {...field} type="datetime-local" className="h-8 text-xs" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          {/* Low Priority */}
          <div className="p-4 bg-green-50/50 dark:bg-green-950/20 rounded-lg border space-y-3">
            <div className="font-semibold text-green-700 dark:text-green-400 text-sm">Low Priority Window</div>
            <div className="grid grid-cols-2 gap-2">
              <FormField
                control={form.control}
                name={`enrollmentDates.${index}.lowPriorityWindow.startDate`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Start Date</FormLabel>
                    <FormControl>
                      <Input {...field} type="datetime-local" className="h-8 text-xs" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name={`enrollmentDates.${index}.lowPriorityWindow.endDate`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">End Date</FormLabel>
                    <FormControl>
                      <Input {...field} type="datetime-local" className="h-8 text-xs" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default EnrollmentDatesPage;
