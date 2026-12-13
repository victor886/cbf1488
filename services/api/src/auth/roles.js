// Entitlements come only from the stored account. currentRole selects a view;
// it never grants a new entitlement.
export function roleMetadata(user) {
  const availableRoles = [user.memberId ? 'member' : 'visitor']
  if (user.role === 'admin' || user.roles?.includes('admin')) availableRoles.push('admin')
  const preferred = user.currentRole || user.role
  const currentRole = availableRoles.includes(preferred) ? preferred : availableRoles[0]
  return { availableRoles, currentRole, role: currentRole }
}
