using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TodoApp.Api.Contracts;
using TodoApp.Api.Data;

namespace TodoApp.Api.Controllers;

[ApiController]
[Route("api/todos")]
public class TodosController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<TodoResponse>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<TodoResponse>>> List(CancellationToken cancellationToken)
    {
        var todos = await db.Todos
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        // SQLite cannot ORDER BY DateTimeOffset, so the newest-first order is applied in memory.
        var ordered = todos
            .OrderByDescending(todo => todo.CreatedAt)
            .ThenByDescending(todo => todo.Id)
            .Select(ToResponse)
            .ToList();

        return Ok(ordered);
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType(typeof(TodoResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TodoResponse>> GetById(int id, CancellationToken cancellationToken)
    {
        var todo = await db.Todos
            .AsNoTracking()
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken);

        if (todo is null)
        {
            return TodoNotFound(id);
        }

        return Ok(ToResponse(todo));
    }

    [HttpPost]
    [ProducesResponseType(typeof(TodoResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<TodoResponse>> Create(
        CreateTodoRequest request,
        CancellationToken cancellationToken)
    {
        var todo = new Todo
        {
            Title = request.Title.Trim(),
            IsCompleted = false,
            CreatedAt = DateTimeOffset.UtcNow,
        };

        db.Todos.Add(todo);
        await db.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = todo.Id }, ToResponse(todo));
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(typeof(TodoResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TodoResponse>> Update(
        int id,
        UpdateTodoRequest request,
        CancellationToken cancellationToken)
    {
        var todo = await db.Todos.FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (todo is null)
        {
            return TodoNotFound(id);
        }

        var isCompleted = request.IsCompleted!.Value;
        if (isCompleted != todo.IsCompleted)
        {
            todo.CompletedAt = isCompleted ? DateTimeOffset.UtcNow : null;
        }

        todo.Title = request.Title.Trim();
        todo.IsCompleted = isCompleted;

        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToResponse(todo));
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var todo = await db.Todos.FirstOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (todo is null)
        {
            return TodoNotFound(id);
        }

        db.Todos.Remove(todo);
        await db.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    private ActionResult TodoNotFound(int id)
    {
        return Problem(
            title: "Todo not found",
            detail: $"No todo exists with id {id}.",
            statusCode: StatusCodes.Status404NotFound);
    }

    private static TodoResponse ToResponse(Todo todo)
    {
        return new TodoResponse(todo.Id, todo.Title, todo.IsCompleted, todo.CreatedAt, todo.CompletedAt);
    }
}
