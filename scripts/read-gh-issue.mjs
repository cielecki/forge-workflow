#!/usr/bin/env node
import {
  escapeXml,
  fetchMinimizedComments,
  getCurrentRepo,
  isValidNumber,
  parsePaginatedJson,
  renderTimelineActivity,
  run,
  sortActivitiesChronologically
} from './gh-helpers.mjs'

// Validate issue number
const issueNumber = process.argv[2]
if (!issueNumber) {
  console.error('Usage: node read-gh-issue.mjs <issue-number>')
  process.exit(1)
}

if (!isValidNumber(issueNumber)) {
  console.error(`Error: Invalid issue number "${issueNumber}". Must be numeric.`)
  process.exit(1)
}

try {
  // Detect current repo
  const repo = getCurrentRepo()
  const [owner, repoName] = repo.split('/')

  // Track warnings for incomplete data
  const warnings = []

  // Fetch minimized comment status via GraphQL (isPR = false for issues)
  const minimizedComments = fetchMinimizedComments(owner, repoName, issueNumber, false)

  // Fetch all data
  let issueData, commentsData, timelineData

  try {
    issueData = run(`gh api repos/${repo}/issues/${issueNumber}`)
  } catch (_err) {
    console.error(
      `Error: Could not fetch issue #${issueNumber}. Make sure the issue exists and you have access.`
    )
    process.exit(1)
  }

  try {
    commentsData = run(`gh api --paginate repos/${repo}/issues/${issueNumber}/comments`)
  } catch (err) {
    console.error('Warning: Could not fetch comments')
    warnings.push({
      type: 'comments',
      message: err.message || 'Unknown error'
    })
    commentsData = '[]'
  }

  try {
    timelineData = run(`gh api --paginate repos/${repo}/issues/${issueNumber}/timeline`)
  } catch (err) {
    console.error('Warning: Could not fetch timeline')
    warnings.push({
      type: 'timeline',
      message: err.message || 'Unknown error'
    })
    timelineData = '[]'
  }

  // Parse all data
  let issue, comments, timeline

  try {
    issue = JSON.parse(issueData)
  } catch (err) {
    console.error('Error: Failed to parse issue data as JSON')
    throw err
  }

  comments = parsePaginatedJson(commentsData)
  timeline = parsePaginatedJson(timelineData)

  const out = []
  out.push(`<issue number="${issueNumber}">`)
  out.push(`  <title>${escapeXml(issue.title ?? '')}</title>`)
  out.push('')

  // Issue Metadata
  out.push('  <metadata>')
  out.push(`    <author>${escapeXml(issue.user?.login ?? 'unknown')}</author>`)
  out.push(`    <state>${escapeXml(issue.state ?? 'unknown')}</state>`)
  if (issue.closed_at) {
    out.push(`    <closed>${escapeXml(issue.closed_at)}</closed>`)
  }
  if (issue.labels && issue.labels.length > 0) {
    out.push('    <labels>')
    for (const label of issue.labels) {
      out.push(`      <label>${escapeXml(label.name ?? '')}</label>`)
    }
    out.push('    </labels>')
  }
  if (issue.assignees && issue.assignees.length > 0) {
    out.push('    <assignees>')
    for (const assignee of issue.assignees) {
      out.push(`      <assignee>${escapeXml(assignee.login ?? '')}</assignee>`)
    }
    out.push('    </assignees>')
  }
  if (issue.milestone) {
    out.push(`    <milestone>${escapeXml(issue.milestone.title ?? '')}</milestone>`)
  }
  out.push('  </metadata>')
  out.push('')

  // Add warnings section if any data failed to fetch
  if (warnings.length > 0) {
    out.push('  <warnings>')
    for (const warning of warnings) {
      out.push(`    <warning type="${warning.type}">`)
      out.push(`      <message>${escapeXml(warning.message)}</message>`)
      out.push('    </warning>')
    }
    out.push('  </warnings>')
    out.push('')
  }

  // Issue Description
  out.push('  <description>')
  if (issue.body?.trim()) {
    out.push(`    ${escapeXml(issue.body.trim())}`)
  } else {
    out.push('    (no description provided)')
  }
  out.push('  </description>')
  out.push('')

  out.push('  <timeline>')

  // Build chronological timeline of all activity
  const activities = []

  // Add comments (exclude minimized/hidden comments)
  for (const comment of comments) {
    if (!comment?.created_at) continue
    // Skip minimized (hidden) comments using GraphQL data
    if (comment.node_id && minimizedComments.get(comment.node_id)) continue
    activities.push({
      type: 'comment',
      date: comment.created_at,
      author: comment.user?.login ?? 'unknown',
      body: comment.body ?? ''
    })
  }

  // Add timeline events (labels, assignments, references, etc.)
  for (const event of timeline) {
    if (!event.created_at && !event.submitted_at) continue

    const date = event.submitted_at || event.created_at

    if (event.event === 'labeled' || event.event === 'unlabeled') {
      activities.push({
        type: event.event,
        date: date,
        author: event.actor?.login ?? 'unknown',
        label: event.label?.name ?? 'unknown'
      })
    } else if (event.event === 'assigned' || event.event === 'unassigned') {
      activities.push({
        type: event.event,
        date: date,
        author: event.actor?.login ?? 'unknown',
        assignee: event.assignee?.login ?? 'unknown'
      })
    } else if (event.event === 'closed' || event.event === 'reopened') {
      activities.push({
        type: event.event,
        date: date,
        author: event.actor?.login ?? 'unknown'
      })
    } else if (event.event === 'referenced') {
      activities.push({
        type: 'referenced',
        date: date,
        author: event.actor?.login ?? 'unknown',
        commit_id: event.commit_id ?? null
      })
    } else if (event.event === 'cross-referenced') {
      // Cross-references can be from issues or pull requests
      const sourceNumber = event.source?.issue?.number ?? null
      const sourceType = event.source?.issue?.pull_request ? 'pr' : 'issue'
      activities.push({
        type: 'cross-referenced',
        date: date,
        source: sourceNumber,
        source_type: sourceType
      })
    } else if (event.event === 'milestoned' || event.event === 'demilestoned') {
      activities.push({
        type: event.event,
        date: date,
        author: event.actor?.login ?? 'unknown',
        milestone: event.milestone?.title ?? 'unknown'
      })
    }
  }

  // Sort chronologically
  sortActivitiesChronologically(activities)

  // Render timeline using shared helper function
  for (const activity of activities) {
    out.push(...renderTimelineActivity(activity, '    '))
  }

  out.push('  </timeline>')
  out.push('</issue>')

  // Output to stdout
  console.log(out.join('\n'))
} catch (error) {
  console.error('Fatal error:', error.message)
  process.exit(1)
}
