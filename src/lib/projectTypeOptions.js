/**
 * Project type options — values match project.project_type exactly.
 * Labels are the display names shown in the UI.
 */
export const PROJECT_TYPE_OPTIONS = [
  { value: 'private',     label: 'Commercial' },
  { value: 'residential', label: 'Residential' },
  { value: 'public',      label: 'Public' },
  { value: 'dot',         label: 'DOT' },
  { value: 'federal',     label: 'Federal' },
];

/**
 * Returns display label for a given project_type value.
 */
export function getProjectTypeLabel(value) {
  return PROJECT_TYPE_OPTIONS.find(o => o.value === value)?.label || value;
}

/**
 * Returns true if a template applies to the given project type.
 * An empty/null applicable_project_types means applies to ALL.
 */
export function templateAppliesToProjectType(template, projectType) {
  const types = template?.applicable_project_types;
  if (!types || types.length === 0) return true;
  return types.includes(projectType);
}