// lib/validation.ts - Input validation and sanitization utilities

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  sanitizedData?: string | string[];
}

// Sanitize string input
export function sanitizeString(input: string): string {
  if (typeof input !== 'string') return '';
  
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove potential HTML tags
    .substring(0, 1000); // Limit length
}

// Validate company name
export function validateCompany(company: string): ValidationResult {
  const errors: string[] = [];
  
  if (!company || typeof company !== 'string') {
    errors.push('Company name is required');
    return { isValid: false, errors };
  }
  
  const sanitized = sanitizeString(company);
  
  if (sanitized.length < 1) {
    errors.push('Company name cannot be empty');
  }
  
  if (sanitized.length > 100) {
    errors.push('Company name must be less than 100 characters');
  }
  
  // Check for suspicious patterns
  if (/<script|javascript:|data:/i.test(sanitized)) {
    errors.push('Company name contains invalid characters');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitizedData: sanitized
  };
}

// Validate role/title
export function validateRole(role: string): ValidationResult {
  const errors: string[] = [];
  
  if (!role || typeof role !== 'string') {
    errors.push('Role is required');
    return { isValid: false, errors };
  }
  
  const sanitized = sanitizeString(role);
  
  if (sanitized.length < 1) {
    errors.push('Role cannot be empty');
  }
  
  if (sanitized.length > 100) {
    errors.push('Role must be less than 100 characters');
  }
  
  // Check for suspicious patterns
  if (/<script|javascript:|data:/i.test(sanitized)) {
    errors.push('Role contains invalid characters');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitizedData: sanitized
  };
}

// Validate year
export function validateYear(year: string): ValidationResult {
  const errors: string[] = [];
  
  if (!year || typeof year !== 'string') {
    errors.push('Year is required');
    return { isValid: false, errors };
  }
  
  const sanitized = sanitizeString(year);
  const yearRegex = /^\d{4}$/;
  
  if (!yearRegex.test(sanitized)) {
    errors.push('Year must be a 4-digit number (e.g., 2024)');
  }
  
  const yearNum = parseInt(sanitized);
  const currentYear = new Date().getFullYear();
  
  if (yearNum < 2020 || yearNum > currentYear + 1) {
    errors.push(`Year must be between 2020 and ${currentYear + 1}`);
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitizedData: sanitized
  };
}

// Validate level
const VALID_LEVELS = ['New Grad', 'Intern', 'Entry Level', 'Mid Level', 'Senior Level', 'Staff', 'Principal', 'Director', 'VP', 'C-Level'];

export function validateLevel(level: string): ValidationResult {
  const errors: string[] = [];
  
  if (!level || typeof level !== 'string') {
    errors.push('Level is required');
    return { isValid: false, errors };
  }
  
  const sanitized = sanitizeString(level);
  if (sanitized.length < 1) {
    errors.push('Level cannot be empty');
    return { isValid: false, errors };
  }

  // Accept "other: custom text" from the form
  if (sanitized.toLowerCase().startsWith('other:')) {
    const custom = sanitized.slice(6).trim();
    if (custom.length < 1) {
      errors.push('Please enter a custom level when choosing Other');
      return { isValid: false, errors };
    }
    if (custom.length > 80) {
      errors.push('Custom level must be less than 80 characters');
      return { isValid: false, errors };
    }
    const normalized = custom.charAt(0).toUpperCase() + custom.slice(1).toLowerCase();
    return { isValid: true, errors: [], sanitizedData: `Other: ${normalized}` };
  }
  
  if (!VALID_LEVELS.includes(sanitized)) {
    errors.push(`Level must be one of: ${VALID_LEVELS.join(', ')}, or Other`);
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitizedData: sanitized
  };
}

// Validate stages array
export function validateStages(stages: unknown): ValidationResult {
  const errors: string[] = [];
  
  if (!Array.isArray(stages)) {
    errors.push('Stages must be an array');
    return { isValid: false, errors };
  }
  
  if (stages.length < 2) {
    errors.push('At least 2 stages are required (including "Applied")');
  }
  
  if (stages.length > 20) {
    errors.push('Maximum 20 stages allowed');
  }
  
  const sanitizedStages: string[] = [];
  
  for (let i = 0; i < stages.length; i++) {
    const stage = stages[i];
    
    if (typeof stage !== 'string') {
      errors.push(`Stage ${i + 1} must be a string`);
      continue;
    }
    
    const sanitized = sanitizeString(stage);
    
    if (sanitized.length < 1) {
      errors.push(`Stage ${i + 1} cannot be empty`);
    }
    
    if (sanitized.length > 100) {
      errors.push(`Stage ${i + 1} must be less than 100 characters`);
    }
    
    // Check for suspicious patterns
    if (/<script|javascript:|data:/i.test(sanitized)) {
      errors.push(`Stage ${i + 1} contains invalid characters`);
    }
    
    sanitizedStages.push(sanitized);
  }
  
  // Check if first stage is "Applied"
  if (sanitizedStages.length > 0 && sanitizedStages[0].toLowerCase() !== 'applied') {
    errors.push('First stage must be "Applied"');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitizedData: sanitizedStages
  };
}

// Validate feedback
export function validateFeedback(feedback: string): ValidationResult {
  const errors: string[] = [];
  
  if (!feedback || typeof feedback !== 'string') {
    errors.push('Feedback is required');
    return { isValid: false, errors };
  }
  
  const sanitized = sanitizeString(feedback);
  
  if (sanitized.length < 5) {
    errors.push('Feedback must be at least 5 characters long');
  }
  
  if (sanitized.length > 2000) {
    errors.push('Feedback must be less than 2000 characters');
  }
  
  // Check for suspicious patterns
  if (/<script|javascript:|data:/i.test(sanitized)) {
    errors.push('Feedback contains invalid characters');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitizedData: sanitized
  };
}

// Validate feedback type
export function validateFeedbackType(type: string): ValidationResult {
  const errors: string[] = [];
  
  if (!type || typeof type !== 'string') {
    errors.push('Feedback type is required');
    return { isValid: false, errors };
  }
  
  const sanitized = sanitizeString(type);
  const validTypes = ['bug', 'suggestion', 'feature', 'other', 'general'];
  
  if (!validTypes.includes(sanitized)) {
    errors.push(`Type must be one of: ${validTypes.join(', ')}`);
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    sanitizedData: sanitized
  };
}

