'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function FeedbackPage() {
  const [feedback, setFeedback] = useState('');
  const [feedbackType, setFeedbackType] = useState('suggestion');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedback.trim()) return;

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          feedback: feedback.trim(),
          type: feedbackType,
        }),
      });

      if (response.ok) {
        setIsSubmitted(true);
        setTimeout(() => {
          router.push('/');
        }, 2000);
      } else {
        alert('Failed to submit feedback. Please try again.');
      }
    } catch (error) {
      console.error('Error submitting feedback:', error);
      alert('Failed to submit feedback. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <main className="min-h-screen bg-[#F8FAFC] dark:bg-gray-900 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-gray-700 rounded-xl shadow-lg p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-2">Thank You!</h1>
          <p className="text-gray-600 mb-4">Your feedback has been submitted successfully.</p>
          <p className="text-sm text-gray-500">Redirecting you back to the homepage...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] dark:bg-gray-900 p-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <header className="bg-white dark:bg-gray-700 shadow-sm border-b border-gray-200 mb-6 rounded-xl">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex flex-col items-center gap-1">
              <h1 className="font-display font-semibold text-2xl sm:text-3xl lg:text-4xl leading-none flex items-baseline gap-1.5">
                <span className="text-[#1f2937] dark:text-[#ffffff] tracking-tight">interview</span>
                <span className="text-[#02A9F7]">stages</span>
              </h1>
              <img src="/logo3-light.png" alt="" aria-hidden="true" className="h-3 sm:h-4 lg:h-5 w-auto object-contain dark:hidden" />
              <img src="/logo3-dark.png" alt="" aria-hidden="true" className="h-3 sm:h-4 lg:h-5 w-auto object-contain hidden dark:block" />
            </div>
          </div>
        </header>

        {/* Back Button */}
        <div className="mb-4">
          <Link
            href="/"
            className="inline-flex items-center px-4 py-2 rounded bg-[#02A9F7] text-white font-medium hover:bg-[#0290d3] transition"
          >
            ‹ Back
          </Link>
        </div>

        {/* Feedback Form */}
        <div className="bg-white dark:bg-gray-700 rounded-xl shadow-lg p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-semibold text-gray-900 dark:text-gray-100 mb-2">Share Your Feedback</h1>
            <p className="text-gray-700 dark:text-gray-300">Help us improve Interview Stages by sharing your thoughts, reporting bugs, or suggesting new features.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Feedback Type */}
            <div>
              <label htmlFor="feedbackType" className="block text-sm font-medium text-gray-800 dark:text-gray-200 mb-2">
                What type of feedback is this?
              </label>
              <select
                id="feedbackType"
                value={feedbackType}
                onChange={(e) => setFeedbackType(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-[#02A9F7] focus:border-transparent text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-700"
              >
                <option value="suggestion">💡 Suggestion</option>
                <option value="bug">🐛 Bug Report</option>
                <option value="feature">✨ Feature Request</option>
                <option value="general">💬 General Feedback</option>
              </select>
            </div>

            {/* Feedback Text */}
            <div>
              <label htmlFor="feedback" className="block text-sm font-medium text-gray-800 dark:text-gray-200 mb-2">
                Your feedback
              </label>
              <textarea
                id="feedback"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Please describe your feedback in detail..."
                rows={6}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-[#02A9F7] focus:border-transparent resize-none text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-700"
                required
              />
              <p className="text-sm text-gray-600 mt-1">
                {feedback.length}/1000 characters
              </p>
            </div>

            {/* Submit Button */}
            <div className="flex gap-3">
              <Link
                href="/"
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-center"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={!feedback.trim() || isSubmitting}
                className="flex-1 bg-[#02A9F7] hover:bg-[#1E40AF] disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-4 py-2 rounded-lg transition-colors font-medium"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          </form>

        </div>
      </div>
    </main>
  );
}
