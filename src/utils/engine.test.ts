import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateGrade,
  calculateStudentStats,
  calculateBatchAnalytics,
  generateWhatsAppMessage,
  parseCSVText,
  SubjectConfig,
  Student,
} from './engine.js';

test('grade calculation adheres to exact percentage boundaries', () => {
  assert.equal(calculateGrade(95), 'A+');
  assert.equal(calculateGrade(90), 'A+');
  assert.equal(calculateGrade(89.9), 'A');
  assert.equal(calculateGrade(75), 'A');
  assert.equal(calculateGrade(74.9), 'B');
  assert.equal(calculateGrade(60), 'B');
  assert.equal(calculateGrade(59.9), 'C');
  assert.equal(calculateGrade(40), 'C');
  assert.equal(calculateGrade(39.9), 'Needs Focus');
  assert.equal(calculateGrade(0), 'Needs Focus');
});

test('ranks and percentages are calculated with tie handling and weakest subject detection', () => {
  const subjects: [SubjectConfig, SubjectConfig, SubjectConfig] = [
    { name: 'Maths', maxMarks: 50 },
    { name: 'Science', maxMarks: 50 },
    { name: 'English', maxMarks: 50 },
  ];

  const students: Student[] = [
    { id: '1', name: 'Priya Verma', phone: '9876543211', marks: [49, 48, 46] }, // 143/150 -> 95.3% -> Rank 1
    { id: '2', name: 'Aarav Sharma', phone: '9876543210', marks: [47, 45, 44] }, // 136/150 -> 90.7% -> Rank 2
    { id: '3', name: 'Ananya Singh', phone: '9876543213', marks: [47, 45, 44] }, // 136/150 -> 90.7% -> Tie Rank 2
    { id: '4', name: 'Kabir Meena', phone: '9876543214', marks: [18, 22, 28] }, // 68/150 -> 45.3% -> Rank 4
  ];

  const calculated = calculateStudentStats(students, subjects);

  assert.equal(calculated[0].rank, 1);
  assert.equal(calculated[0].percentage, 95.3);
  assert.equal(calculated[0].grade, 'A+');

  assert.equal(calculated[1].rank, 2);
  assert.equal(calculated[2].rank, 2); // Tie handled correctly
  assert.equal(calculated[3].rank, 4); // Standard competition ranking skips to 4

  // Check weakest subject for Kabir: Maths is 18/50 (36%), Science 22/50 (44%), English 28/50 (56%)
  assert.equal(calculated[3].weakestSubject, 'Maths');
});

test('batch analytics accurately computes class average, topper, and weakest subject across batch', () => {
  const subjects: [SubjectConfig, SubjectConfig, SubjectConfig] = [
    { name: 'Maths', maxMarks: 50 },
    { name: 'Science', maxMarks: 50 },
    { name: 'English', maxMarks: 50 },
  ];

  const students: Student[] = [
    { id: '1', name: 'Priya Verma', phone: '9876543211', marks: [50, 40, 45] },
    { id: '2', name: 'Aarav Sharma', phone: '9876543210', marks: [45, 30, 45] },
  ];

  const calculated = calculateStudentStats(students, subjects);
  const analytics = calculateBatchAnalytics(calculated, subjects);

  assert.equal(analytics.totalStudents, 2);
  assert.equal(analytics.topperName, 'Priya Verma');
  assert.equal(analytics.topperPercentage, 90);
  // Maths avg: (50+45)/2 = 47.5 (95%)
  // Science avg: (40+30)/2 = 35.0 (70%)
  // English avg: (45+45)/2 = 45.0 (90%)
  // Weakest across batch should be Science
  assert.equal(analytics.weakestSubjectName, 'Science');
});

test('CSV parser handles comma and tab-separated formats and strips headers', () => {
  const csvData = `Name,Phone,Maths,Science,English
Rahul Sharma, 9876543210, 45, 42, 38
Sunita Rao\t9876543211\t48\t49\t50`;

  const parsed = parseCSVText(csvData);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].name, 'Rahul Sharma');
  assert.equal(parsed[0].phone, '9876543210');
  assert.deepEqual(parsed[0].marks, [45, 42, 38]);
  assert.equal(parsed[1].name, 'Sunita Rao');
  assert.deepEqual(parsed[1].marks, [48, 49, 50]);
});

test('WhatsApp message generator formats Hindi and English accurately with student details', () => {
  const subjects: [SubjectConfig, SubjectConfig, SubjectConfig] = [
    { name: 'Maths', maxMarks: 50 },
    { name: 'Science', maxMarks: 50 },
    { name: 'English', maxMarks: 50 },
  ];
  const students: Student[] = [
    { id: '1', name: 'Aarav Sharma', phone: '9876543210', marks: [45, 40, 35] },
  ];
  const calculated = calculateStudentStats(students, subjects);
  const engMsg = generateWhatsAppMessage(
    calculated[0],
    subjects,
    'Apex Academy',
    'Jaipur',
    'Unit Test 1',
    '2026-12-05',
    1,
    'english'
  );
  assert.ok(engMsg.includes('Apex Academy'));
  assert.ok(engMsg.includes('Aarav Sharma'));
  assert.ok(engMsg.includes('Class Rank:* #1 of 1'));

  const hinMsg = generateWhatsAppMessage(
    calculated[0],
    subjects,
    'Apex Academy',
    'Jaipur',
    'Unit Test 1',
    '2026-12-05',
    1,
    'hindi'
  );
  assert.ok(hinMsg.includes('सादर प्रणाम!'));
  assert.ok(hinMsg.includes('Apex Academy'));
  assert.ok(hinMsg.includes('विद्यार्थी का नाम: *Aarav Sharma*'));
  assert.ok(hinMsg.includes('कक्षा रैंक:* #1 / 1'));
});
