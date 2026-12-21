export function createAvatarDraftTracker() {
  let revision = 0
  let token = ''
  let name = ''
  let size = 0
  let sourceFile = null

  function getDraft() {
    return { token, name, size }
  }

  function clearDraft() {
    token = ''
    name = ''
    size = 0
    sourceFile = null
  }

  function clearTokenOnly() {
    token = ''
    sourceFile = null
  }

  function markChanged() {
    revision += 1
    const staleToken = token
    clearDraft()
    return staleToken
  }

  function beginValidate(file = null) {
    return { revision, file }
  }

  function canUseDraftFor(currentFile = null) {
    return Boolean(token) && currentFile === sourceFile
  }

  function applyValidateResponse(snapshot, responseData = {}, currentFile = null) {
    const incomingToken = typeof responseData?.avatar_draft_token === 'string'
      ? responseData.avatar_draft_token
      : ''
    if (!snapshot || snapshot.revision !== revision || snapshot.file !== currentFile) {
      return { accepted: false, staleTokenToCancel: incomingToken, draft: getDraft() }
    }
    token = incomingToken
    name = typeof responseData?.avatar_name === 'string' ? responseData.avatar_name : ''
    size = Number(responseData?.avatar_size || 0)
    sourceFile = incomingToken ? currentFile : null
    return { accepted: true, staleTokenToCancel: '', draft: getDraft() }
  }

  return {
    getDraft,
    clearDraft,
    clearTokenOnly,
    markChanged,
    beginValidate,
    canUseDraftFor,
    applyValidateResponse,
  }
}

export function buildRegistrationFormData({
  action,
  fields,
  selectedFile = null,
  draftTracker,
  preferDraftToken = false,
  removeAvatar = false,
}) {
  const fd = new FormData()
  fd.append('action', action)
  fd.append('email', fields.email)
  fd.append('password', fields.password)
  fd.append('password_confirm', fields.password_confirm)
  fd.append('name', fields.name)

  const draft = draftTracker.getDraft()
  const canUseDraft = draftTracker.canUseDraftFor(selectedFile)

  if (preferDraftToken && canUseDraft) {
    fd.append('draft_avatar_token', draft.token)
  } else if (selectedFile) {
    fd.append('avatar', selectedFile)
  } else if (canUseDraft) {
    fd.append('draft_avatar_token', draft.token)
  }

  if (action === 'validate' && removeAvatar && !selectedFile) {
    fd.append('remove_avatar', '1')
  }
  return fd
}
