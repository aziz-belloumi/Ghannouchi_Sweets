using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Sweets.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize] // <--- This is the magic lock!
public class UsersController : ControllerBase
{
    [HttpGet("me")]
    public IActionResult GetCurrentUser()
    {
        // Because of [Authorize], if we reach this code, the token was valid.
        // The user's info is automatically decoded into HttpContext.User
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var email = User.FindFirstValue(ClaimTypes.Email);
        var fullName = User.FindFirstValue("fullName");

        return Ok(new
        {
            Message = "You are authenticated!",
            UserId = userId,
            Email = email,
            FullName = fullName
        });
    }
}