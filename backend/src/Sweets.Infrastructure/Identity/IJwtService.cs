using System.Security.Claims;

namespace Sweets.Infrastructure.Identity;

public interface IJwtService
{
    string GenerateAccessToken(ApplicationUser user, IList<string> roles);
}