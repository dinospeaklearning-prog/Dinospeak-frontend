export const ACADEMY_BOARDS = ['TN State Board', 'CBSE', 'ICSE'] as const;
export type AcademyBoard = (typeof ACADEMY_BOARDS)[number];

export function getSubjectsForGradeAndBoard(classLevel: number, _board: string): string[] {
  if (classLevel <= 2) {
    return ['English', 'Tamil', 'Mathematics', 'EVS'];
  }
  if (classLevel <= 5) {
    return ['English', 'Tamil', 'Mathematics', 'Science', 'Social Science', 'Computer'];
  }
  if (classLevel <= 10) {
    return ['English', 'Tamil', 'Mathematics', 'Science', 'Social Science', 'Computer Science'];
  }
  return [
    'English',
    'Tamil',
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'Computer Science',
    'Economics',
  ];
}

export function getChaptersForSubject(subject: string, classLevel: number, _board: string): string[] {
  const base = Array.from({ length: 8 }, (_, i) => `Chapter ${i + 1}`);
  if (subject === 'Mathematics' && classLevel <= 5) {
    return ['Chapter 1', 'Chapter 2', 'Chapter 3', 'Chapter 4', 'Chapter 5', 'Chapter 6'];
  }
  if (subject === 'Science' && classLevel === 10) {
    return ['Chapter 1', 'Chapter 2', 'Chapter 3', 'Chapter 4', 'Chapter 5', 'Chapter 6'];
  }
  return base;
}

export function getTopicsForSubjectAndChapter(
  subject: string,
  chapter: string,
  classLevel: number,
  _board: string,
): string[] {
  const sub = subject.toLowerCase();
  if (sub === 'mathematics') {
    if (classLevel <= 5 && chapter === 'Chapter 1') {
      return ['Basic Addition', 'Place Value & Number Sense', 'Word Problems'];
    }
    if (classLevel <= 5 && chapter === 'Chapter 4') {
      return ['Fractions', 'Equivalent Fractions', 'Comparing Fractions'];
    }
    return ['Number Systems', 'Algebraic Expressions', 'Geometry & Measurement', 'Problem Solving'];
  }
  if (sub === 'science' || sub === 'physics') {
    if (classLevel === 10 && chapter === 'Chapter 1') {
      return ['Laws of Motion', 'Inertia & Momentum', "Newton's Three Laws", 'Gravitation'];
    }
    if (classLevel <= 5) {
      return ['Parts of a Plant', 'Photosynthesis', 'States of Matter', 'Human Body & Health'];
    }
    return ['Laws of Motion', 'Light & Optics', 'Electricity & Circuits', 'Chemical Reactions'];
  }
  if (sub === 'english') {
    if (chapter === 'Chapter 3') {
      return ['Types of Tenses', 'Present Tense', 'Past Tense', 'Future Tense'];
    }
    return ['Present Tense', 'Parts of Speech', 'Reading Comprehension', 'Sentence Formation'];
  }
  if (sub === 'tamil') {
    return ['இலக்கணம் (Grammar)', 'உயிர் & மெய் எழுத்துக்கள்', 'செய்யுள் (Poetry)', 'உரைநடை'];
  }
  if (sub === 'social science') {
    return ['Our Earth & Environment', 'Ancient History', 'Civics & Democracy', 'Resources'];
  }
  if (sub.includes('computer')) {
    return ['Computer Basics', 'Algorithms & Logic', 'HTML & Web Design', 'Python Fundamentals'];
  }
  return ['Core Concepts', 'Worked Examples', 'Practice Exercises'];
}
