-- Normalize legacy optional free-text fields into JSON string arrays.
-- New writes store Resume.targetRoleNotes and OptimizationBatch.customGoal as serialized string[].
UPDATE "Resume"
SET "targetRoleNotes" = json_array("targetRoleNotes")
WHERE "targetRoleNotes" IS NOT NULL
  AND trim("targetRoleNotes") <> ''
  AND NOT json_valid("targetRoleNotes");

UPDATE "Resume"
SET "targetRoleNotes" = NULL
WHERE "targetRoleNotes" IS NOT NULL
  AND trim("targetRoleNotes") = '';

UPDATE "OptimizationBatch"
SET "customGoal" = json_array("customGoal")
WHERE "customGoal" IS NOT NULL
  AND trim("customGoal") <> ''
  AND NOT json_valid("customGoal");

UPDATE "OptimizationBatch"
SET "customGoal" = NULL
WHERE "customGoal" IS NOT NULL
  AND trim("customGoal") = '';
