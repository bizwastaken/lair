// Only the check itself belongs in the badge, never the rest of the sentence.
// Keep horizontal whitespace separate from line breaks in Markdown blocks.
const skill = 'Acrobatics|Animal[ \\t]+Handling|Arcana|Athletics|Deception|History|Insight|Intimidation|Investigation|Medicine|Nature|Perception|Performance|Persuasion|Religion|Sleight[ \\t]+of[ \\t]+Hand|Stealth|Survival';
const ability = 'Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma|STR|DEX|CON|INT|WIS|CHA';
const checks = new RegExp('\\bDC[ \\t]*(?:[-\u2013\u2014:][ \\t]*)?\\d{1,2}\\b(?:[ \\t]+(?:'+skill+'|(?:'+ability+')(?:[ \\t]+\\((?:'+skill+')\\))?)(?!\\w))?', 'gi');

export const difficultyChecks = (text:string) => text.matchAll(checks);
