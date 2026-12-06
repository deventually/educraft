/**
 * "Instellingen en delen" of a design, per form (design routes, step 6): the details, the
 * schedule and the blocks its form needs (`settingsSections`), plus any block that still holds
 * something, so nothing goes out of sight. A form the design does not fit (`sizeRefusals`) is
 * switched off in the details, with what has to go first. A workshop, single lesson or single
 * test can go into a course from here ("Onderbrengen bij een cursus", deel 6).
 */
import { Fragment, type ReactNode } from "react";
import { type DossierTarget, CourseEvidence } from "./CourseEvidence";
import { CourseCopy } from "./CourseCopy";
import { CourseMembers, type CourseMembersProps } from "./CourseMembers";
import { CourseSchedule } from "./CourseSchedule";
import { CourseSettings } from "./CourseSettings";
import { DisciplinesSection } from "./DisciplinesSection";
import { type LinkedWorkItem, LinkedWorkSection } from "./LinkedWorkSection";
import { ModuleGuideSection } from "./ModuleGuideSection";
import { PlaceInCourse } from "./PlaceInCourse";
import {
  CourseProgrammes,
  type CourseProgrammesData,
} from "~/components/programmes/CourseProgrammes";
import { ShareWithTeam, type ShareWithTeamProps } from "~/components/sharing/ShareWithTeam";
import { isLoose, type PlaceTarget } from "~/lib/courses/place";
import { settingsSections, sizeRefusals } from "~/lib/courses/sizeSettings";
import { COURSE_SIZES, type CourseData, type CourseSize } from "~/lib/courses/types";
import { useT } from "~/lib/i18n/useT";

export function CourseSettingsTab({
  course,
  profiles,
  isOwner,
  dossiers,
  linkedWork,
  programmes,
  sharing,
  members,
  placeTargets = [],
}: {
  course: { id: string; name: string; contextProfileId: string | null; data: CourseData };
  profiles: { id: string; name: string }[];
  isOwner: boolean;
  dossiers: DossierTarget[];
  linkedWork: LinkedWorkItem[];
  programmes: CourseProgrammesData;
  sharing: ShareWithTeamProps;
  members: CourseMembersProps | null;
  /** The courses a workshop, single lesson or single test can go into (deel 6). */
  placeTargets?: PlaceTarget[];
}) {
  const f = useT().designForm;
  const { data } = course;
  const placed = programmes.placed.length > 0 || (programmes.lines?.length ?? 0) > 0;
  const refused: Partial<Record<CourseSize, string>> = {};
  for (const size of COURSE_SIZES) {
    const why = size === (data.size ?? "course") ? [] : sizeRefusals(data, { placed }, size);
    if (why.length > 0)
      refused[size] = [f.refusedChoice, ...why.map((r) => f.refused[r])].join(" ");
  }
  const sections = settingsSections(data.size, {
    disciplines: (data.disciplines?.length ?? 0) > 0,
    members: (members?.members.length ?? 0) > 0 || (members?.teams?.length ?? 0) > 0,
    programmes: placed,
  });
  const blocks: Record<(typeof sections)[number], ReactNode> = {
    disciplines: <DisciplinesSection data={data} />,
    moduleGuide: <ModuleGuideSection courseId={course.id} data={data} />,
    evidence: <CourseEvidence data={data} dossiers={dossiers} />,
    linkedWork: <LinkedWorkSection work={linkedWork} data={data} />,
    programmes: <CourseProgrammes {...programmes} />,
    sharing: <ShareWithTeam {...sharing} />,
    members: members && <CourseMembers {...members} />,
  };
  return (
    <>
      <CourseSettings
        courseId={course.id}
        name={course.name}
        contextProfileId={course.contextProfileId}
        data={data}
        profiles={profiles}
        isOwner={isOwner}
        refused={refused}
      />
      <CourseSchedule schedule={data.schedule} size={data.size} />
      {sections.map((s) => (
        <Fragment key={s}>{blocks[s]}</Fragment>
      ))}
      {isLoose(data) && (
        <PlaceInCourse targets={placeTargets} canMove={members?.myRole !== "editor"} />
      )}
      {members?.myRole !== "editor" && <CourseCopy name={course.name} data={data} />}
    </>
  );
}
