import type { ReactNode } from "react";
import type { Tool } from "~/lib/registry/types";
import type { FormValues } from "~/lib/forms/values";
import { useT } from "~/lib/i18n/useT";
import { CoursePicker } from "../CoursePicker";
import { DynamicForm } from "../DynamicForm";
import { Button } from "../ui";

interface ChatSetupCardProps {
  tool: Tool;
  courses: { id: string; name: string }[];
  courseId: string;
  onSelectCourse: (id: string) => void;
  values: FormValues;
  onChange: (name: string, value: FormValues[string]) => void;
  onSubmit: () => void;
  /** Under the form: what goes to the AI (anonymiseerpoort PR 3). */
  children?: ReactNode;
}

/** Sandbox gate: a focused card the user fills once before the chat opens. */
export function ChatSetupCard({
  tool,
  courses,
  courseId,
  onSelectCourse,
  values,
  onChange,
  onSubmit,
  children,
}: ChatSetupCardProps) {
  const t = useT();
  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="rounded-[22px] border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            {t.chat.setupHeading}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t.chat.sandboxHint}</p>
        </div>
        <div className="space-y-4">
          <CoursePicker courses={courses} value={courseId} onChange={onSelectCourse} />
          <DynamicForm fields={tool.inputs} values={values} onChange={onChange} />
          {children}
        </div>
        <Button onClick={onSubmit} className="mt-4">
          {t.chat.continue}
        </Button>
      </div>
    </div>
  );
}
