# Glossary

**Project**: A named collection of Tasks.

**Task**: A unit of work in a Project, with a title, description, tags and a Status. "Task" covers every task, Subtasks included.

**Status**: Where a Task stands: To Do, In Progress or Completed. Each Task has its own Status. A Parent Task's Status is never worked out from its Subtasks, and changing one never changes the other.

**Parent Task**: A Task that has one or more Subtasks. A Parent Task cannot itself be a Subtask.

**Subtask**: A Task that belongs to a Parent Task. It is a full Task, with its own Status, tags and description. It is always in the same Project as its Parent Task. There is only one level: a Subtask cannot have Subtasks. When the Parent Task is deleted, its Subtasks are deleted too.
_Avoid_: child task, sub-item, checklist item

**Top-level Task**: A Task that has no Parent Task.

**Progress**: How many of a Parent Task's Subtasks are Completed, out of the total (for example "2/5").

**Comment**: A note added to a Task, made of plain text and the time it was posted. Comments have no author. A Comment can be edited or deleted, and an edited Comment is marked as edited.

**Test Case**: A description of one behaviour a Project should have, with a title, a plain-text description (steps and expected result) and an optional Category. Numbered per Project (TC-1, TC-2, …); a number is not reused. A Test Case has no result stored in the database: a person marks it Passed, Failed or Not run by hand, and that mark lives only in their browser.

**Test Category**: A named group of a Project's Test Cases. Deleting one leaves its Test Cases Uncategorized.
