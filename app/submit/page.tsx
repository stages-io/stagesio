//app/submit/page.tsx
"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function SubmitPage() {
  const router = useRouter();
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [year, setYear] = useState("");
  const [level, setLevel] = useState("");
  const [stages, setStages] = useState(["Applied"]);
  const [suggestions, setSuggestions] = useState<{name: string}[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const [roleSuggestions, setRoleSuggestions] = useState<{name: string}[]>([]);
  const [showRoleSuggestions, setShowRoleSuggestions] = useState(false);
  const [selectedRoleSuggestionIndex, setSelectedRoleSuggestionIndex] = useState(-1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | undefined>(undefined);
  const roleDebounceRef = useRef<NodeJS.Timeout | undefined>(undefined);

  // Debounced company search
  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (company.length >= 2) {
      debounceRef.current = setTimeout(async () => {
        try {
          const response = await fetch(`/api/company-suggestions?q=${encodeURIComponent(company)}`);
          const data = await response.json();
          setSuggestions(data.suggestions || []);
          setShowSuggestions(true);
          setSelectedSuggestionIndex(-1);
        } catch (error) {
          console.error("Error fetching suggestions:", error);
          setSuggestions([]);
          setShowSuggestions(false);
        }
      }, 300);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [company]);

  // Debounced role search
  useEffect(() => {
    if (roleDebounceRef.current) {
      clearTimeout(roleDebounceRef.current);
    }

    if (role.length >= 2) {
      roleDebounceRef.current = setTimeout(async () => {
        try {
          const response = await fetch(`/api/role-suggestions?q=${encodeURIComponent(role)}`);
          const data = await response.json();
          setRoleSuggestions(data.suggestions || []);
          setShowRoleSuggestions(true);
          setSelectedRoleSuggestionIndex(-1);
        } catch (error) {
          console.error("Error fetching role suggestions:", error);
          setRoleSuggestions([]);
          setShowRoleSuggestions(false);
        }
      }, 300);
    } else {
      setRoleSuggestions([]);
      setShowRoleSuggestions(false);
    }

    return () => {
      if (roleDebounceRef.current) {
        clearTimeout(roleDebounceRef.current);
      }
    };
  }, [role]);

  const handleCompanyChange = (value: string) => {
    setCompany(value);
    setShowSuggestions(true);
  };

  const selectSuggestion = (suggestion: {name: string}) => {
    setCompany(suggestion.name);
    setShowSuggestions(false);
    setSelectedSuggestionIndex(-1);
  };

  const handleRoleChange = (value: string) => {
    setRole(value);
    setShowRoleSuggestions(true);
  };

  const selectRoleSuggestion = (suggestion: {name: string}) => {
    setRole(suggestion.name);
    setShowRoleSuggestions(false);
    setSelectedRoleSuggestionIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || suggestions.length === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedSuggestionIndex(prev => 
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedSuggestionIndex(prev => 
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
        break;
      case "Enter":
        e.preventDefault();
        if (selectedSuggestionIndex >= 0) {
          selectSuggestion(suggestions[selectedSuggestionIndex]);
        }
        break;
      case "Escape":
        setShowSuggestions(false);
        setSelectedSuggestionIndex(-1);
        break;
    }
  };

  const handleRoleKeyDown = (e: React.KeyboardEvent) => {
    if (!showRoleSuggestions || roleSuggestions.length === 0) return;

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setSelectedRoleSuggestionIndex(prev => 
          prev < roleSuggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setSelectedRoleSuggestionIndex(prev => 
          prev > 0 ? prev - 1 : roleSuggestions.length - 1
        );
        break;
      case "Enter":
        e.preventDefault();
        if (selectedRoleSuggestionIndex >= 0) {
          selectRoleSuggestion(roleSuggestions[selectedRoleSuggestionIndex]);
        }
        break;
      case "Escape":
        setShowRoleSuggestions(false);
        setSelectedRoleSuggestionIndex(-1);
        break;
    }
  };

  const handleStageChange = (value: string, index: number) => {
    const updatedStages = [...stages];
    updatedStages[index] = value;
    setStages(updatedStages);
  };

  const addStage = () => setStages([...stages, ""]);
  const removeStage = (index: number) => {
    const updatedStages = stages.filter((_, i) => i !== index);
    setStages(updatedStages);
  };

  const isOtherLevel = level.startsWith("other:");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSubmitting) return;

    const stagesAfterApplied = stages.filter(stage => stage && stage !== "Applied");
    if (stagesAfterApplied.length < 2) {
      alert("❌ Please add at least two stages after 'Applied' to make your submission meaningful.");
      return;
    }

    const yearRegex = /^\d{4}$/;
    if (!yearRegex.test(year)) {
      alert("❌ Please enter a valid 4-digit year (e.g., 2024).");
      return;
    }

    const yearNum = parseInt(year, 10);
    const currentYear = new Date().getFullYear();
    if (yearNum < 2020 || yearNum > currentYear + 1) {
      alert(`❌ Year must be between 2020 and ${currentYear + 1}.`);
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company, role, year, level, stages }),
      });

      if (!res.ok) {
        let message = "Something went wrong. Please try again.";
        try {
          const data = await res.json();
          if (data.error) message = data.error;
          if (Array.isArray(data.details) && data.details.length) {
            message += "\n\n" + data.details.join("\n");
          } else if (data.message) {
            message += "\n\n" + data.message;
          }
          if (res.status === 429 && typeof data.resetTime === "number") {
            const secs = Math.max(1, Math.ceil((data.resetTime - Date.now()) / 1000));
            message += `\n\nYou can try again in about ${secs} second${secs === 1 ? "" : "s"}.`;
          }
        } catch {
          message = `Request failed (${res.status}). Please try again.`;
        }
        throw new Error(message);
      }

      alert("✅ Submission saved!");
      router.push("/");
    } catch (err) {
      console.error("❌ Error submitting:", err);
      alert(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-100 dark:bg-gray-900 p-8">
      <div className="max-w-xl mx-auto bg-white dark:bg-gray-800 shadow-md p-6 rounded-xl">
        <h1 className="text-2xl font-bold mb-4 text-gray-900 dark:text-gray-100 text-center">
          Submit an Interview Process
        </h1>

        {/* ✅ Back Button */}
      <div className="mb-4">
        <Link
          href="/"
    className="inline-flex items-center px-4 py-2 rounded bg-[#02A9F7] text-white font-medium hover:bg-[#0290d3] transition"
        >
          ‹ Back
        </Link>
      </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Company */}
          <div className="relative">
            <label className="block text-gray-800 mb-1 font-medium">Company</label>
            <input
              type="text"
              value={company}
              onChange={(e) => handleCompanyChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              onFocus={() => company.length >= 2 && setShowSuggestions(true)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800"
              required
              autoComplete="off"
            />
            
            {/* Suggestions Dropdown */}
            {showSuggestions && suggestions.length > 0 && !suggestions.some(s => s.name.toLowerCase() === company.toLowerCase()) && (
              <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-48 overflow-y-auto">
                {suggestions.map((suggestion, index) => (
                  <div
                    key={suggestion.name}
                    className={`px-3 py-2 cursor-pointer text-sm ${
                      index === selectedSuggestionIndex
                        ? "bg-[#02A9F7] text-white"
                        : "hover:bg-gray-100 text-gray-800"
                    }`}
                    onClick={() => selectSuggestion(suggestion)}
                  >
                    <div className="font-medium">{suggestion.name}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Role */}
          <div className="relative">
            <label className="block text-gray-800 mb-1 font-medium">Role</label>
            <input
              type="text"
              value={role}
              onChange={(e) => handleRoleChange(e.target.value)}
              onKeyDown={handleRoleKeyDown}
              onBlur={() => setTimeout(() => setShowRoleSuggestions(false), 200)}
              onFocus={() => role.length >= 2 && setShowRoleSuggestions(true)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800"
              required
              autoComplete="off"
            />
            
            {/* Role Suggestions Dropdown */}
            {showRoleSuggestions && roleSuggestions.length > 0 && !roleSuggestions.some(s => s.name.toLowerCase() === role.toLowerCase()) && (
              <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-48 overflow-y-auto">
                {roleSuggestions.map((suggestion, index) => (
                  <div
                    key={suggestion.name}
                    className={`px-3 py-2 cursor-pointer text-sm ${
                      index === selectedRoleSuggestionIndex
                        ? "bg-[#02A9F7] text-white"
                        : "hover:bg-gray-100 text-gray-800"
                    }`}
                    onClick={() => selectRoleSuggestion(suggestion)}
                  >
                    <div className="font-medium">{suggestion.name}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Year */}
          <div>
            <label className="block text-gray-800 mb-1 font-medium">Year</label>
            <input
              type="text"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800"
              placeholder="Enter a 4-digit year (e.g., 2024)"
              pattern="\d{4}"
              maxLength={4}
              required
            />
          </div>

          {/* Level */}
          <div>
            <label className="block text-gray-800 mb-1 font-medium">Level</label>
            {!isOtherLevel ? (
              <select
                value={level}
                onChange={(e) =>
                  setLevel(e.target.value === "Other" ? "other:" : e.target.value)
                }
                className="w-full appearance-none border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800 bg-white dark:bg-gray-700"
                required
              >
                <option value="">Select level...</option>
                <option>Intern</option>
                <option>New Grad</option>
                <option>Entry Level</option>
                <option>Mid Level</option>
                <option>Senior Level</option>
                <option>Staff</option>
                <option>Principal</option>
                <option>Director</option>
                <option>VP</option>
                <option>C-Level</option>
                <option value="Other">Other</option>
              </select>
            ) : (
              <input
                type="text"
                placeholder="Enter custom level"
                value={level.replace("other:", "")}
                onChange={(e) => setLevel(`other:${e.target.value}`)}
                className="w-full border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800"
                required
              />
            )}
          </div>

          {/* Stages */}
          <div>
            <label className="block text-gray-800 mb-2 font-medium">Stages</label>
            
            {/* Applied Stage (First) */}
            <div className="flex items-center gap-2 mb-2">
              <input
                type="text"
                value="Applied"
                disabled
                className="flex-1 bg-gray-100 text-gray-800 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 cursor-not-allowed"
              />
            </div>

            {/* Dynamic Stages with Arrows */}
            {stages.slice(1).map((stage, index) => {
              const actualIndex = index + 1;
              const isOther = stage.startsWith("other:");

              return (
                <div key={actualIndex}>
                  {/* Arrow pointing down */}
                  <div className="flex justify-center mb-1">
                    <span className="text-gray-400 text-sm">↓</span>
                  </div>
                  
                  {/* Stage input */}
                  <div className="flex items-center gap-2 mb-2">
                    {!isOther ? (
                      <select
                        value={stage}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === "Other") {
                            handleStageChange("other:", actualIndex);
                          } else {
                            handleStageChange(value, actualIndex);
                          }
                        }}
                        className="flex-1 appearance-none border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800 bg-white dark:bg-gray-700"
                        required
                      >
                        <option value="">Select stage...</option>
                        <option>Online Assessment</option>
                        <option>Recruiter Screen</option>
                        <option>Behavioral Interview</option>
                        <option>Technical Interview: Single</option>
                        <option>Technical Interviews: Back-to-back</option>
                        <option>Team Matching</option>
                        <option>Offer</option>
                        <option value="Other">Other</option>
                      </select>
                    ) : (
                      <input
                        type="text"
                        placeholder="Enter custom stage"
                        value={stage.replace("other:", "")}
                        onChange={(e) =>
                          handleStageChange(`other:${e.target.value}`, actualIndex)
                        }
                        className="flex-1 border border-gray-300 dark:border-gray-600 rounded px-3 py-2 text-gray-800"
                        required
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => removeStage(actualIndex)}
                      className="text-red-500 font-semibold px-2"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={addStage}
              className="text-[#02A9F7] font-medium mt-2"
            >
              + Add Stage
            </button>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full py-2 rounded font-semibold transition-colors ${
              isSubmitting
                ? "bg-gray-400 text-gray-200 cursor-not-allowed"
                : "bg-[#02A9F7] hover:bg-[#0290d3] text-white"
            }`}
          >
            {isSubmitting ? (
              <div className="flex items-center justify-center">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Submitting...
              </div>
            ) : (
              "Submit"
            )}
          </button>
        </form>
      </div>
    </main>
  );
}
