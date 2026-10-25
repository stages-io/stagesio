import { NextRequest, NextResponse } from 'next/server';
import { validateFeedback, validateFeedbackType } from '@/lib/validation';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  try {
    // Check rate limit
    const rateLimitResult = await checkRateLimit(request, RATE_LIMITS.FEEDBACK);
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { 
          error: 'Rate limit exceeded', 
          message: rateLimitResult.message,
          resetTime: rateLimitResult.resetTime
        },
        { 
          status: 429,
          headers: {
            'X-RateLimit-Limit': RATE_LIMITS.FEEDBACK.maxRequests.toString(),
            'X-RateLimit-Remaining': rateLimitResult.remaining.toString(),
            'X-RateLimit-Reset': rateLimitResult.resetTime.toString(),
            'Retry-After': Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000).toString()
          }
        }
      );
    }

    const { feedback, type } = await request.json();

    // Validate inputs
    const feedbackValidation = validateFeedback(feedback);
    const typeValidation = validateFeedbackType(type);

    const allErrors = [
      ...feedbackValidation.errors,
      ...typeValidation.errors
    ];

    if (allErrors.length > 0) {
      return NextResponse.json({ 
        error: 'Validation failed', 
        details: allErrors 
      }, { status: 400 });
    }

    // Email content
    const sanitizedType = typeValidation.sanitizedData as string;
    const sanitizedFeedback = feedbackValidation.sanitizedData as string;
    
    const subject = `Stages.io Feedback - ${sanitizedType.charAt(0).toUpperCase() + sanitizedType.slice(1)}`;
    const emailBody = `
New feedback received for Stages.io:

Type: ${sanitizedType.charAt(0).toUpperCase() + sanitizedType.slice(1)}
Date: ${new Date().toLocaleString()}
User Agent: ${request.headers.get('user-agent') || 'Unknown'}

Feedback:
${sanitizedFeedback}

---
This feedback was submitted through the Stages.io feedback form.
    `.trim();

    // Send email using Resend API directly
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'feedback@interviewstages.com',
        to: 'contact.stages.io@gmail.com',
        subject: subject,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #333; border-bottom: 2px solid #02A9F7; padding-bottom: 10px;">
              New Feedback for Stages.io
            </h2>
            
            <div style="background: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
              <p><strong>Type:</strong> ${sanitizedType.charAt(0).toUpperCase() + sanitizedType.slice(1)}</p>
              <p><strong>Date:</strong> ${new Date().toLocaleString()}</p>
              <p><strong>User Agent:</strong> ${request.headers.get('user-agent') || 'Unknown'}</p>
            </div>
            
            <div style="background: white; padding: 20px; border: 1px solid #ddd; border-radius: 5px;">
              <h3 style="color: #333; margin-top: 0;">Feedback:</h3>
              <p style="white-space: pre-wrap; line-height: 1.6;">${sanitizedFeedback}</p>
            </div>
            
            <p style="color: #666; font-size: 12px; margin-top: 20px;">
              This feedback was submitted through the Stages.io feedback form.
            </p>
          </div>
        `,
        text: emailBody
      }),
    });

    if (!resendResponse.ok) {
      const errorData = await resendResponse.json();
      console.error('Resend API error:', errorData);
      return NextResponse.json(
        { error: 'Failed to send email' }, 
        { status: 500 }
      );
    }

    const data = await resendResponse.json();
    console.log('📧 Email sent successfully:', data);

    return NextResponse.json({ 
      success: true, 
      message: 'Feedback submitted successfully' 
    });

  } catch (error) {
    console.error('Error processing feedback:', error);
    return NextResponse.json(
      { error: 'Failed to submit feedback' }, 
      { status: 500 }
    );
  }
}
