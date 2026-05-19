export interface Template {
  id: string;
  name: string;
  description: string;
  category: 'blog' | 'business' | 'academic' | 'creative' | 'personal';
  content: string;
  icon: string;
}

export const templates: Template[] = [
  {
    id: 'blog-post',
    name: 'Blog Post',
    description: 'A structured blog post with introduction, body, and conclusion',
    category: 'blog',
    content: `# Blog Post Title

## Introduction

Write your introduction here - hook the reader and provide context for what the article will cover.

## Main Content

### Section 1

Your first main point goes here.

### Section 2

Your second main point goes here.

### Section 3

Your third main point goes here.

## Conclusion

Summarize your key points and provide a call to action or final thought.
`,
    icon: 'FileText'
  },
  {
    id: 'business-email',
    name: 'Business Email',
    description: 'Professional email template for business communication',
    category: 'business',
    content: `Dear [Recipient Name],

I hope this email finds you well.

[Purpose of email - state your main point clearly]

[Provide any necessary context or details]

[Call to action or next steps]

Best regards,
[Your Name]`,
    icon: 'Mail'
  },
  {
    id: 'meeting-notes',
    name: 'Meeting Notes',
    description: 'Document meeting discussions, action items, and decisions',
    category: 'business',
    content: `# Meeting Notes

**Date:** [Date]
**Attendees:** [Names]
**Location:** [Location/Video Call]

## Agenda
1. 
2. 
3. 

## Discussion Points

### Topic 1


### Topic 2


## Action Items
| Task | Owner | Due Date |
|------|-------|----------|
|      |       |          |

## Next Meeting
`,
    icon: 'Clipboard'
  },
  {
    id: 'research-paper',
    name: 'Research Paper',
    description: 'Academic paper structure with abstract, methodology, and references',
    category: 'academic',
    content: `# Title

## Abstract
[Summary of the research - 150-300 words]

## Introduction
[Background and context]
[Research question or thesis]
[Overview of paper structure]

## Literature Review
[Summary of existing research]
[Gaps in current knowledge]

## Methodology
[Research design]
[Data collection]
[Analysis methods]

## Results
[Presentation of findings]
[Data visualizations if applicable]

## Discussion
[Interpretation of results]
[Implications]
[Limitations]

## Conclusion
[Summary of key findings]
[Future research directions]

## References
`,
    icon: 'BookOpen'
  },
  {
    id: 'cover-letter',
    name: 'Cover Letter',
    description: 'Professional cover letter for job applications',
    category: 'business',
    content: `[Your Name]
[Your Address]
[Email] | [Phone]
[Date]

Dear [Hiring Manager Name],

I am writing to express my interest in the [Position Title] position at [Company Name]. With my background in [Field/Industry] and experience in [Relevant Skills], I am confident that I would be a valuable addition to your team.

In my current role at [Current/Previous Company], I:
- [Achievement 1]
- [Achievement 2]
- [Achievement 3]

I am particularly drawn to [Company Name] because [Reason - company values, mission, etc.].

Thank you for considering my application. I look forward to the opportunity to discuss how my skills and experience align with your needs.

Sincerely,
[Your Name]`,
    icon: 'UserPlus'
  },
  {
    id: 'press-release',
    name: 'Press Release',
    description: 'News announcement template for media outreach',
    category: 'business',
    content: `FOR IMMEDIATE RELEASE

[Date]

[Company Name] Announces [News]

[City, State] — [Company Name], a leading [industry description], today announced [major news].

"[Quote from CEO or spokesperson]," said [Name], [Title].

About [Company Name]:
[Brief company description - mission, key facts, achievements]

Media Contact:
[Name]
[Title]
[Email]
[Phone]
`,
    icon: 'Megaphone'
  },
  {
    id: 'creative-story',
    name: 'Creative Story',
    description: 'Fiction writing template with scene structure',
    category: 'creative',
    content: `# Story Title

## Chapter 1

### Scene 1 - Setting

[Describe the setting and time]

### Scene 1 - Characters

[Introduce characters]

### Scene 1 - Action

[Beginning of the plot]

---

### Scene 2

[Continue the story]

---

## Chapter 2

[Continue developing the plot]
`,
    icon: 'Sparkles'
  },
  {
    id: 'personal-journal',
    name: 'Personal Journal',
    description: 'Daily journaling template for reflection',
    category: 'personal',
    content: `# Journal Entry

**Date:** [Date]
**Mood:** [Emoji or word]
**Weather:** [Weather]

## Gratitude
3 things I'm grateful for today:
1. 
2. 
3. 

## Highlights
What were the best moments?



## Challenges
What was difficult?



## Lessons
What did I learn?



## Tomorrow
What are my goals for tomorrow?


---
*This entry was written in Magic Writer*
`,
    icon: 'Heart'
  }
];

export function getTemplatesByCategory(category: Template['category']): Template[] {
  return templates.filter(t => t.category === category);
}

export function getTemplateById(id: string): Template | undefined {
  return templates.find(t => t.id === id);
}

export function searchTemplates(query: string): Template[] {
  const lowerQuery = query.toLowerCase();
  return templates.filter(t => 
    t.name.toLowerCase().includes(lowerQuery) ||
    t.description.toLowerCase().includes(lowerQuery) ||
    t.category.toLowerCase().includes(lowerQuery)
  );
}
