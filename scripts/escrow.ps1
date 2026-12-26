param([Parameter(Mandatory=$true)][ValidateSet('export','import')] [string]$Mode)
$ErrorActionPreference='Stop'
function Read-EscrowPassword {
    $secure=Read-Host 'Independent backup password (20+ characters from a password manager)' -AsSecureString
    $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try {
        $text=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
        if($text.Length -lt 20){throw 'Password too short'}
        return [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($text))
    } finally {[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr);$secure.Dispose()}
}
$encoded=Read-EscrowPassword
try {
    if($Mode -eq 'export' -and $encoded -cne (Read-EscrowPassword)){throw 'Passwords differ'}
    $encoded | node scripts/escrow.mjs $Mode
    if($LASTEXITCODE -ne 0){throw 'Key operation failed'}
} finally {Clear-Variable encoded}
