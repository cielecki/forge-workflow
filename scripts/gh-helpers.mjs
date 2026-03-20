/**
 * Shared helper functions for GitHub data fetching scripts
 */

import { execSync } from 'node:child_process'

// Constants
const SHORT_SHA_LENGTH = 7
const MAX_ERROR_LINE_LENGTH = 100
const REPO_NAME_PATTERN = /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+$/

/**
 * Executes a shell command and returns the output.
 * @param {string} cmd - Command to execute
 * @returns {string} Command output
 */
export function run(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] })
  } catch (error) {
    console.error(`Error executing command: ${cmd}`)
    console.error(error.message)
    throw error
  }
}

/**
 * Parses paginated JSON output from gh CLI.
 * gh --paginate returns multiple JSON arrays concatenated, we need to merge them.
 * @param {string} output - Raw output from gh api --paginate
 * @returns {Array} Merged array of all results
 */
export function parsePaginatedJson(output) {
  if (!output || !output.trim()) {
    return []
  }

  const lines = output.trim().split('\n')
  const results = []

  for (const line of lines) {
    if (!line.trim()) continue
    try {
      const parsed = JSON.parse(line)
      if (Array.isArray(parsed)) {
        results.push(...parsed)
      } else {
        results.push(parsed)
      }
    } catch (_err) {
      console.error(
        `Warning: Failed to parse JSON line: ${line.substring(0, MAX_ERROR_LINE_LENGTH)}...`
      )
    }
  }

  return results
}

/**
 * Escapes XML special characters.
 * @param {string|null|undefined} str - String to escape
 * @returns {string} Escaped string
 */
export function escapeXml(str) {
  if (!str) return ''
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Renders an XML element with attributes and optional children.
 * @param {string} name - Element name
 * @param {Object} attrs - Attributes object
 * @param {Array<string>|null} children - Child lines
 * @param {string} indent - Indentation string
 * @returns {Array<string>} Lines of XML
 */
export function renderXmlElement(name, attrs = {}, children = null, indent = '') {
  const out = []
  const attrStr = Object.entries(attrs)
    .filter(([_, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `${k}="${escapeXml(v)}"`)
    .join(' ')

  if (!children || children.length === 0) {
    out.push(`${indent}<${name}${attrStr ? ` ${attrStr}` : ''} />`)
  } else {
    out.push(`${indent}<${name}${attrStr ? ` ${attrStr}` : ''}>`)
    out.push(...children.map((c) => (typeof c === 'string' ? c : c.line)))
    out.push(`${indent}</${name}>`)
  }

  return out
}

/**
 * Validates that a number string is numeric.
 * @param {string} num - Number to validate
 * @returns {boolean} True if valid numeric string
 */
export function isValidNumber(num) {
  return /^\d+$/.test(num)
}

/**
 * Sorts activities chronologically by date.
 * @param {Array} activities - Array of activity objects with date property
 * @returns {Array} Sorted activities
 */
export function sortActivitiesChronologically(activities) {
  return activities.sort((a, b) => {
    const dateA = new Date(a.date).getTime()
    const dateB = new Date(b.date).getTime()
    return dateA - dateB
  })
}

/**
 * Truncates a SHA to short format.
 * @param {string} sha - Full SHA hash
 * @returns {string} Truncated SHA
 */
export function shortSha(sha) {
  return sha ? sha.substring(0, SHORT_SHA_LENGTH) : ''
}

/**
 * Gets the current repository in owner/repo format.
 * @returns {string} Repository name
 * @throws {Error} If repository cannot be detected or is invalid
 */
export function getCurrentRepo() {
  try {
    const repo = run(`gh repo view --json nameWithOwner -q .nameWithOwner`).trim()
    if (!repo) {
      throw new Error('Could not detect repository')
    }

    // Validate repository name format to prevent command injection
    if (!REPO_NAME_PATTERN.test(repo)) {
      throw new Error(`Invalid repository name format: "${repo}". Expected format: owner/repo`)
    }

    return repo
  } catch (err) {
    if (err.message.includes('Invalid repository name format')) {
      console.error(err.message)
    } else {
      console.error(
        "Error: Could not detect repository. Make sure you're in a git repository and gh CLI is authenticated."
      )
    }
    throw err
  }
}

/**
 * Fetches minimized status for PR/issue comments using GraphQL API with pagination.
 * Returns a Map of comment node_id -> isMinimized boolean.
 * @param {string} owner - Repository owner
 * @param {string} repo - Repository name
 * @param {string} number - Pull request or issue number
 * @param {boolean} isPR - True if fetching for PR, false for issue
 * @returns {Map<string, boolean>} Map of node_id to isMinimized status
 */
export function fetchMinimizedComments(owner, repo, number, isPR = true) {
  const minimizedMap = new Map()

  try {
    if (isPR) {
      // Fetch PR comments with pagination
      let hasNextPage = true
      let cursor = null

      while (hasNextPage) {
        const query = `
          query($owner: String!, $repo: String!, $number: Int!, $cursor: String) {
            repository(owner: $owner, name: $repo) {
              pullRequest(number: $number) {
                comments(first: 100, after: $cursor) {
                  pageInfo {
                    hasNextPage
                    endCursor
                  }
                  nodes {
                    id
                    isMinimized
                  }
                }
              }
            }
          }
        `

        const cursorArg = cursor ? `-f cursor='${cursor}'` : ''
        const result = run(
          `gh api graphql -f query='${query}' -f owner='${owner}' -f repo='${repo}' -F number=${number} ${cursorArg}`
        )
        const data = JSON.parse(result)

        const comments = data.data?.repository?.pullRequest?.comments
        if (comments?.nodes) {
          for (const comment of comments.nodes) {
            if (comment?.id) {
              minimizedMap.set(comment.id, comment.isMinimized === true)
            }
          }
        }

        hasNextPage = comments?.pageInfo?.hasNextPage ?? false
        cursor = comments?.pageInfo?.endCursor ?? null
      }

      // Fetch PR reviews with pagination
      hasNextPage = true
      cursor = null

      while (hasNextPage) {
        const query = `
          query($owner: String!, $repo: String!, $number: Int!, $cursor: String) {
            repository(owner: $owner, name: $repo) {
              pullRequest(number: $number) {
                reviews(first: 100, after: $cursor) {
                  pageInfo {
                    hasNextPage
                    endCursor
                  }
                  nodes {
                    id
                    comments(first: 100) {
                      pageInfo {
                        hasNextPage
                        endCursor
                      }
                      nodes {
                        id
                        isMinimized
                      }
                    }
                  }
                }
              }
            }
          }
        `

        const cursorArg = cursor ? `-f cursor='${cursor}'` : ''
        const result = run(
          `gh api graphql -f query='${query}' -f owner='${owner}' -f repo='${repo}' -F number=${number} ${cursorArg}`
        )
        const data = JSON.parse(result)

        const reviews = data.data?.repository?.pullRequest?.reviews
        if (reviews?.nodes) {
          for (const review of reviews.nodes) {
            // For each review, paginate through its comments
            if (review?.comments) {
              let reviewCommentsHasNext = review.comments.pageInfo?.hasNextPage ?? false
              let reviewCommentsCursor = review.comments.pageInfo?.endCursor ?? null

              // Process first page of review comments
              if (review.comments.nodes) {
                for (const comment of review.comments.nodes) {
                  if (comment?.id) {
                    minimizedMap.set(comment.id, comment.isMinimized === true)
                  }
                }
              }

              // Fetch remaining pages of review comments
              while (reviewCommentsHasNext) {
                const reviewCommentsQuery = `
                  query($owner: String!, $repo: String!, $reviewId: ID!, $cursor: String) {
                    node(id: $reviewId) {
                      ... on PullRequestReview {
                        comments(first: 100, after: $cursor) {
                          pageInfo {
                            hasNextPage
                            endCursor
                          }
                          nodes {
                            id
                            isMinimized
                          }
                        }
                      }
                    }
                  }
                `

                const reviewResult = run(
                  `gh api graphql -f query='${reviewCommentsQuery}' -f owner='${owner}' -f repo='${repo}' -f reviewId='${review.id}' -f cursor='${reviewCommentsCursor}'`
                )
                const reviewData = JSON.parse(reviewResult)

                const reviewComments = reviewData.data?.node?.comments
                if (reviewComments?.nodes) {
                  for (const comment of reviewComments.nodes) {
                    if (comment?.id) {
                      minimizedMap.set(comment.id, comment.isMinimized === true)
                    }
                  }
                }

                reviewCommentsHasNext = reviewComments?.pageInfo?.hasNextPage ?? false
                reviewCommentsCursor = reviewComments?.pageInfo?.endCursor ?? null
              }
            }
          }
        }

        hasNextPage = reviews?.pageInfo?.hasNextPage ?? false
        cursor = reviews?.pageInfo?.endCursor ?? null
      }
    } else {
      // Fetch issue comments with pagination
      let hasNextPage = true
      let cursor = null

      while (hasNextPage) {
        const query = `
          query($owner: String!, $repo: String!, $number: Int!, $cursor: String) {
            repository(owner: $owner, name: $repo) {
              issue(number: $number) {
                comments(first: 100, after: $cursor) {
                  pageInfo {
                    hasNextPage
                    endCursor
                  }
                  nodes {
                    id
                    isMinimized
                  }
                }
              }
            }
          }
        `

        const cursorArg = cursor ? `-f cursor='${cursor}'` : ''
        const result = run(
          `gh api graphql -f query='${query}' -f owner='${owner}' -f repo='${repo}' -F number=${number} ${cursorArg}`
        )
        const data = JSON.parse(result)

        const comments = data.data?.repository?.issue?.comments
        if (comments?.nodes) {
          for (const comment of comments.nodes) {
            if (comment?.id) {
              minimizedMap.set(comment.id, comment.isMinimized === true)
            }
          }
        }

        hasNextPage = comments?.pageInfo?.hasNextPage ?? false
        cursor = comments?.pageInfo?.endCursor ?? null
      }
    }

    return minimizedMap
  } catch (err) {
    console.error('Warning: Could not fetch minimized comment status via GraphQL:', err.message)
    return new Map() // Return empty map on error
  }
}

/**
 * Render timeline activity as XML
 * @param {Object} activity - Timeline activity object
 * @param {string} indent - Indentation
 * @returns {string[]} XML lines
 */
export function renderTimelineActivity(activity, indent = '') {
  const out = []

  if (activity.type === 'commit') {
    const attrs = {
      sha: activity.sha,
      author: activity.author
    }
    const children = [`      <message>${escapeXml(activity.message)}</message>`]
    if (activity.fullMessage !== activity.message) {
      children.push(`      <full-message>${escapeXml(activity.fullMessage)}</full-message>`)
    }
    out.push(...renderXmlElement('commit', attrs, children, indent))
  } else if (activity.type === 'comment') {
    const attrs = { author: activity.author }
    const children = [`      <body>${escapeXml(activity.body)}</body>`]
    out.push(...renderXmlElement('comment', attrs, children, indent))
  } else if (activity.type === 'review_comment') {
    const attrs = {
      author: activity.author,
      path: activity.path
    }
    if (activity.line !== null) {
      attrs.line = activity.line
    }
    const children = []
    if (activity.diff_hunk) {
      children.push(`      <diff-hunk>${escapeXml(activity.diff_hunk)}</diff-hunk>`)
    }
    children.push(`      <body>${escapeXml(activity.body)}</body>`)
    out.push(...renderXmlElement('review-comment', attrs, children, indent))
  } else if (activity.type === 'review') {
    const attrs = {
      author: activity.author,
      state: activity.state
    }
    const children = []
    if (activity.body) {
      children.push(`      <body>${escapeXml(activity.body)}</body>`)
    }
    out.push(...renderXmlElement('review', attrs, children, indent))
  } else if (activity.type === 'labeled' || activity.type === 'unlabeled') {
    const attrs = {
      action: activity.type,
      author: activity.author,
      label: activity.label
    }
    out.push(...renderXmlElement('label-event', attrs, [], indent))
  } else if (activity.type === 'assigned' || activity.type === 'unassigned') {
    const attrs = {
      action: activity.type,
      author: activity.author,
      assignee: activity.assignee
    }
    out.push(...renderXmlElement('assignment-event', attrs, [], indent))
  } else if (activity.type === 'closed' || activity.type === 'reopened') {
    const attrs = {
      action: activity.type,
      author: activity.author
    }
    out.push(...renderXmlElement('state-event', attrs, [], indent))
  } else if (activity.type === 'referenced') {
    const attrs = {
      author: activity.author
    }
    if (activity.commit_id) {
      attrs.commit_id = shortSha(activity.commit_id)
    }
    out.push(...renderXmlElement('reference', attrs, [], indent))
  } else if (activity.type === 'cross-referenced') {
    const attrs = {}
    if (activity.source !== null) {
      // Differentiate between issue and PR references
      if (activity.source_type === 'pr') {
        attrs.source_pr = activity.source
      } else {
        attrs.source_issue = activity.source
      }
    }
    out.push(...renderXmlElement('cross-reference', attrs, [], indent))
  } else if (activity.type === 'milestoned' || activity.type === 'demilestoned') {
    const attrs = {
      action: activity.type,
      author: activity.author,
      milestone: activity.milestone
    }
    out.push(...renderXmlElement('milestone-event', attrs, [], indent))
  }

  return out
}
