import React from 'react';
import { CourseManagement } from '@/components/admin/CourseManagement';
import { ExportData } from '@/components/admin/ExportData';

// Mock data for demonstration
const mockCourses = [
  {
    id: '1',
    title: 'Beginner Spanish',
    description: 'Introduction to Spanish language basics including vocabulary, grammar, and simple conversations.',
    students: ['user1', 'user2', 'user3'],
    assignments: [
      {
        id: 'a1',
        title: 'Basic Greetings',
        description: 'Practice common Spanish greetings and introductions.',
        dueDate: new Date('2025-03-15'),
        submissions: []
      },
      {
        id: 'a2',
        title: 'Present Tense Verbs',
        description: 'Complete exercises using regular verbs in present tense.',
        dueDate: new Date('2025-03-22'),
        submissions: []
      }
    ]
  },
  {
    id: '2',
    title: 'Intermediate French',
    description: 'Advance your French skills with complex grammar, expanded vocabulary, and cultural insights.',
    students: ['user4', 'user5'],
    assignments: [
      {
        id: 'a3',
        title: 'Past Tense Narrative',
        description: 'Write a short story using past tense verbs.',
        dueDate: new Date('2025-03-18'),
        submissions: []
      }
    ]
  }
];

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-transparent px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-7xl">
      <header className="mb-10 text-center">
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.16em] text-indigo-800">Workspace</p>
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-950">Admin dashboard</h1>
        <p className="mt-3 text-gray-600">Manage courses, students, and export data</p>
      </header>
      
      <div className="space-y-10">
        {/* Course Management Section */}
        <section>
          <CourseManagement courses={mockCourses} />
        </section>
        
        {/* Export Data Section */}
        <section>
          <ExportData />
        </section>
      </div>
      </div>
    </div>
  );
}
