export interface SubjectConfig {
  name: string;
  maxMarks: number;
}

export interface Student {
  id: string;
  name: string;
  phone: string;
  marks: [number, number, number];
  whatsappSent?: boolean;
}

export interface StudentCalculated {
  id: string;
  name: string;
  phone: string;
  marks: [number, number, number];
  totalMarks: number;
  maxTotalMarks: number;
  percentage: number;
  grade: string;
  rank: number;
  weakestSubject: string;
  subjectPercentages: [number, number, number];
  whatsappSent: boolean;
}

export interface BatchAnalytics {
  totalStudents: number;
  classAveragePercentage: number;
  topperName: string;
  topperPercentage: number;
  weakestSubjectName: string;
  subjectAverages: { name: string; maxMarks: number; avgMarks: number; avgPercentage: number }[];
}

export function calculateGrade(percentage: number): string {
  if (percentage >= 90) return 'A+';
  if (percentage >= 75) return 'A';
  if (percentage >= 60) return 'B';
  if (percentage >= 40) return 'C';
  return 'Needs Focus';
}

export function calculateStudentStats(
  students: Student[],
  subjects: [SubjectConfig, SubjectConfig, SubjectConfig]
): StudentCalculated[] {
  const maxTotal = subjects.reduce((sum, s) => sum + (s.maxMarks > 0 ? s.maxMarks : 1), 0);

  // First pass: compute totals, percentages, weakest subject
  const intermediate = students.map((st) => {
    const m0 = Math.max(0, Number(st.marks[0]) || 0);
    const m1 = Math.max(0, Number(st.marks[1]) || 0);
    const m2 = Math.max(0, Number(st.marks[2]) || 0);

    const total = m0 + m1 + m2;
    const pct = maxTotal > 0 ? (total / maxTotal) * 100 : 0;
    const roundedPct = Math.round(pct * 10) / 10;

    const sub0Pct = subjects[0].maxMarks > 0 ? (m0 / subjects[0].maxMarks) * 100 : 0;
    const sub1Pct = subjects[1].maxMarks > 0 ? (m1 / subjects[1].maxMarks) * 100 : 0;
    const sub2Pct = subjects[2].maxMarks > 0 ? (m2 / subjects[2].maxMarks) * 100 : 0;

    let weakest = subjects[0].name;
    let minSubPct = sub0Pct;

    if (sub1Pct < minSubPct) {
      minSubPct = sub1Pct;
      weakest = subjects[1].name;
    }
    if (sub2Pct < minSubPct) {
      minSubPct = sub2Pct;
      weakest = subjects[2].name;
    }

    return {
      id: st.id,
      name: st.name.trim(),
      phone: st.phone.trim().replace(/\D/g, '').slice(-10),
      marks: [m0, m1, m2] as [number, number, number],
      totalMarks: total,
      maxTotalMarks: maxTotal,
      percentage: roundedPct,
      grade: calculateGrade(roundedPct),
      rank: 1,
      weakestSubject: weakest,
      subjectPercentages: [
        Math.round(sub0Pct * 10) / 10,
        Math.round(sub1Pct * 10) / 10,
        Math.round(sub2Pct * 10) / 10,
      ] as [number, number, number],
      whatsappSent: Boolean(st.whatsappSent),
    };
  });

  // Sort descending by total marks for rank calculation
  const sortedByScore = [...intermediate].sort((a, b) => b.totalMarks - a.totalMarks);

  // Standard competition ranking (1, 2, 2, 4...)
  let currentRank = 1;
  for (let i = 0; i < sortedByScore.length; i++) {
    if (i > 0 && sortedByScore[i].totalMarks < sortedByScore[i - 1].totalMarks) {
      currentRank = i + 1;
    }
    sortedByScore[i].rank = currentRank;
  }

  // Create lookup map for rank
  const rankMap = new Map<string, number>();
  for (const s of sortedByScore) {
    rankMap.set(s.id, s.rank);
  }

  return intermediate.map((s) => ({
    ...s,
    rank: rankMap.get(s.id) || 1,
  }));
}

export function calculateBatchAnalytics(
  calculatedStudents: StudentCalculated[],
  subjects: [SubjectConfig, SubjectConfig, SubjectConfig]
): BatchAnalytics {
  if (calculatedStudents.length === 0) {
    return {
      totalStudents: 0,
      classAveragePercentage: 0,
      topperName: 'N/A',
      topperPercentage: 0,
      weakestSubjectName: 'N/A',
      subjectAverages: subjects.map((s) => ({
        name: s.name,
        maxMarks: s.maxMarks,
        avgMarks: 0,
        avgPercentage: 0,
      })),
    };
  }

  const total = calculatedStudents.length;
  const avgPct =
    Math.round(
      (calculatedStudents.reduce((sum, s) => sum + s.percentage, 0) / total) * 10
    ) / 10;

  // Batch topper (highest percentage)
  let topper = calculatedStudents[0];
  for (const s of calculatedStudents) {
    if (s.percentage > topper.percentage) {
      topper = s;
    }
  }

  // Subject averages
  const subSums = [0, 0, 0];
  for (const s of calculatedStudents) {
    subSums[0] += s.marks[0];
    subSums[1] += s.marks[1];
    subSums[2] += s.marks[2];
  }

  const subjectAverages = subjects.map((sub, i) => {
    const avgMarks = Math.round((subSums[i] / total) * 10) / 10;
    const avgPercentage =
      sub.maxMarks > 0 ? Math.round(((subSums[i] / total) / sub.maxMarks) * 1000) / 10 : 0;
    return {
      name: sub.name,
      maxMarks: sub.maxMarks,
      avgMarks,
      avgPercentage,
    };
  });

  // Weakest subject across batch (lowest avg percentage)
  let weakestSub = subjectAverages[0];
  for (const sa of subjectAverages) {
    if (sa.avgPercentage < weakestSub.avgPercentage) {
      weakestSub = sa;
    }
  }

  return {
    totalStudents: total,
    classAveragePercentage: avgPct,
    topperName: topper.name || 'N/A',
    topperPercentage: topper.percentage,
    weakestSubjectName: weakestSub.name,
    subjectAverages,
  };
}

export function generateWhatsAppMessage(
  student: StudentCalculated,
  subjects: [SubjectConfig, SubjectConfig, SubjectConfig],
  instituteName: string,
  city: string,
  testTitle: string,
  testDate: string,
  totalStudents: number,
  language: 'hindi' | 'english'
): string {
  const sName = student.name;
  const s0 = subjects[0];
  const s1 = subjects[1];
  const s2 = subjects[2];

  if (language === 'hindi') {
    return `सादर प्रणाम!
*${instituteName}* (${city})
*${testTitle}*
दिनांक: ${testDate}

विद्यार्थी का नाम: *${sName}*

📊 *विषयवार अंक:*
• ${s0.name}: ${student.marks[0]}/${s0.maxMarks} (${student.subjectPercentages[0]}%)
• ${s1.name}: ${student.marks[1]}/${s1.maxMarks} (${student.subjectPercentages[1]}%)
• ${s2.name}: ${student.marks[2]}/${s2.maxMarks} (${student.subjectPercentages[2]}%)

📈 *कुल प्राप्तांक:* ${student.totalMarks}/${student.maxTotalMarks} (${student.percentage}%)
🏆 *कक्षा रैंक:* #${student.rank} / ${totalStudents}
🎖️ *ग्रेड:* ${student.grade}
💡 *मार्गदर्शन/सुझाव:* ${student.weakestSubject} में विशेष अभ्यास और नियमित रिवीजन की आवश्यकता है।

हम आपके बच्चे के उज्ज्वल भविष्य की कामना करते हैं।
सादर,
*${instituteName}* टीम`;
  }

  return `Respected Parent,
Greetings from *${instituteName}* (${city}).
Here is the performance report of *${sName}* for *${testTitle}* held on ${testDate}:

📊 *Subject-wise Scores:*
• ${s0.name}: ${student.marks[0]}/${s0.maxMarks} (${student.subjectPercentages[0]}%)
• ${s1.name}: ${student.marks[1]}/${s1.maxMarks} (${student.subjectPercentages[1]}%)
• ${s2.name}: ${student.marks[2]}/${s2.maxMarks} (${student.subjectPercentages[2]}%)

📈 *Total Marks:* ${student.totalMarks}/${student.maxTotalMarks} (${student.percentage}%)
🏆 *Class Rank:* #${student.rank} of ${totalStudents}
🎖️ *Grade:* ${student.grade}
💡 *Focus Area:* ${student.weakestSubject} requires additional attention and regular practice.

Best regards,
*${instituteName}*`;
}

export function parseCSVText(rawText: string): Array<{ name: string; phone: string; marks: [number, number, number] }> {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const result: Array<{ name: string; phone: string; marks: [number, number, number] }> = [];

  for (const line of lines) {
    // Delimiter can be comma or tab
    const parts = line.includes('\t') ? line.split('\t') : line.split(',');
    if (parts.length < 2) continue;

    const first = parts[0].trim().toLowerCase();
    if (first === 'name' || first === 'student name' || first === 'student') {
      continue; // skip header
    }

    const name = parts[0].trim();
    const phone = parts[1].replace(/\D/g, '').slice(-10);
    const m0 = parts.length > 2 ? Number(parts[2].trim()) || 0 : 0;
    const m1 = parts.length > 3 ? Number(parts[3].trim()) || 0 : 0;
    const m2 = parts.length > 4 ? Number(parts[4].trim()) || 0 : 0;

    if (name) {
      result.push({
        name,
        phone,
        marks: [m0, m1, m2],
      });
    }
  }

  return result;
}
