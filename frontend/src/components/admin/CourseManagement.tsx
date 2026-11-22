"use client"

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Course } from '@/types';
import { Plus, Edit, Trash2, Users, FileText } from 'lucide-react';

interface CourseManagementProps {
  courses: Course[];
}

export function CourseManagement({ courses }: CourseManagementProps) {
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold tracking-tight text-slate-950">Course Management</h2>
        <Button className="flex items-center">
          <Plus className="mr-2 h-4 w-4" />
          Create Course
        </Button>
      </div>
      
      {courses.length === 0 ? (
        <Card variant="outline">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="mb-4 rounded-2xl bg-orange-50 p-4">
              <FileText className="h-8 w-8 text-orange-700" />
            </div>
            <h3 className="mb-2 text-lg font-bold text-slate-950">No Courses Yet</h3>
            <p className="mb-6 max-w-md text-center text-slate-600">
              Create your first course to start assigning lessons and tracking student progress.
            </p>
            <Button className="flex items-center">
              <Plus className="mr-2 h-4 w-4" />
              Create First Course
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <CourseCard 
              key={course.id} 
              course={course} 
              onSelect={() => setSelectedCourse(course)}
            />
          ))}
        </div>
      )}
      
      {selectedCourse && (
        <CourseDetail 
          course={selectedCourse} 
          onClose={() => setSelectedCourse(null)}
        />
      )}
    </div>
  );
}

function CourseCard({ course, onSelect }: { course: Course; onSelect: () => void }) {
  return (
    <Card 
      variant="outline" 
      className="cursor-pointer transition-shadow hover:shadow-md"
      onClick={onSelect}
    >
      <CardContent className="p-6">
        <h3 className="text-lg font-semibold mb-2">{course.title}</h3>
        <p className="mb-4 line-clamp-2 text-sm text-slate-600">{course.description}</p>
        
        <div className="flex items-center text-sm text-slate-600">
          <Users className="h-4 w-4 mr-1" />
          <span>{course.students.length} students</span>
        </div>
        
        <div className="mt-1 flex items-center text-sm text-slate-600">
          <FileText className="h-4 w-4 mr-1" />
          <span>{course.assignments.length} assignments</span>
        </div>
        
        <div className="flex justify-end mt-4 space-x-2">
          <Button variant="ghost" size="sm" className="text-slate-600">
            <Edit className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className="text-red-700">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function CourseDetail({ course, onClose }: { course: Course; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<'students' | 'assignments'>('students');
  
  return (
    <Card variant="outline">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{course.title}</CardTitle>
        <Button variant="outline" onClick={onClose}>Close</Button>
      </CardHeader>
      <CardContent>
        <div className="mb-6">
          <p className="text-slate-600">{course.description}</p>
        </div>
        
        <div className="border-b border-gray-200 mb-4">
          <div className="flex space-x-4">
            <button
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'students'
                  ? 'border-orange-700 text-orange-800'
                    : 'border-transparent text-slate-600 hover:text-slate-950'
              }`}
              onClick={() => setActiveTab('students')}
            >
              Students
            </button>
            <button
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'assignments'
                  ? 'border-orange-700 text-orange-800'
                    : 'border-transparent text-slate-600 hover:text-slate-950'
              }`}
              onClick={() => setActiveTab('assignments')}
            >
              Assignments
            </button>
          </div>
        </div>
        
        {activeTab === 'students' ? (
          <div>
            {course.students.length === 0 ? (
              <p className="py-8 text-center text-slate-600">No students enrolled yet.</p>
            ) : (
              <div className="space-y-2">
                {/* Student list would go here */}
                <p>Student list placeholder</p>
              </div>
            )}
            <div className="mt-4">
              <Button variant="outline" className="w-full">
                <Plus className="mr-2 h-4 w-4" />
                Add Students
              </Button>
            </div>
          </div>
        ) : (
          <div>
            {course.assignments.length === 0 ? (
              <p className="py-8 text-center text-slate-600">No assignments created yet.</p>
            ) : (
              <div className="space-y-2">
                {/* Assignment list would go here */}
                <p>Assignment list placeholder</p>
              </div>
            )}
            <div className="mt-4">
              <Button variant="outline" className="w-full">
                <Plus className="mr-2 h-4 w-4" />
                Create Assignment
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
